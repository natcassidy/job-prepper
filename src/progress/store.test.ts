import { describe, expect, it } from 'vitest';
import { catchUp, causeOf, checkOf, type Event, fits, play, start } from '../engine/run';
import { begin, over, work } from '../engine/shift';
import { tickets } from '../tickets/shared/all';
import { ticket } from '../tickets/site-wont-open';
import session3 from './samples/session-3.json?raw';
import session13 from './samples/session-13.json?raw';
import version1 from './samples/version-1.json?raw';
import {
  createStore,
  finish,
  finishCall,
  finishShift,
  keep,
  keepCall,
  keepShift,
  read,
  rewrite,
} from './store';

function memory(start: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(start));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

const run = start(ticket, 'old-record', 'guided');

describe('saving', () => {
  it('gives an unfinished run back exactly as it was', () => {
    const storage = memory();
    const hinted = play(ticket, run, { do: 'hint' });
    createStore(() => storage).update(keep(hinted));
    expect(createStore(() => storage).get().saved.current[ticket.id]).toEqual(hinted);
  });

  it('keeps a finished run as its result, without the log', () => {
    const store = createStore(() => memory());
    store.update(keep(run));
    const hinted = play(ticket, run, { do: 'hint' });
    store.update(finish(hinted, '2026-03-09T13:00:00.000Z'));
    const { current, runs, writeUps } = store.get().saved;
    expect(current).toEqual({});
    expect(runs).toEqual([
      {
        ticket: 'site-wont-open',
        cause: 'old-record',
        round: 'guided',
        at: '2026-03-09T13:00:00.000Z',
        helped: true,
        wrong: 0,
        commands: [],
      },
    ]);
    expect(writeUps).toHaveLength(1);
  });

  it('remembers what was typed, for the Notebook', () => {
    const store = createStore(() => memory());
    const line = 'Resolve-DnsName lms.centre.test';
    let typed = start(ticket, 'old-record', 'solo');
    for (const command of [line, 'nonsense', line]) {
      typed = play(ticket, typed, { do: 'act', action: { do: 'run', on: 'caller', command } });
    }
    store.update(finish(typed, '2026-03-09T13:00:00.000Z'));
    expect(store.get().saved.runs[0]?.commands).toEqual([line]);
  });

  it('lets a write-up be changed, and only that one', () => {
    const store = createStore(() => memory());
    store.update(finish(run, '2026-03-09T13:00:00.000Z'));
    store.update(finish(run, '2026-03-10T13:00:00.000Z'));
    const words = { what: 'One.', fix: 'Two.', prevent: 'Three.' };
    store.update(rewrite('2026-03-10T13:00:00.000Z', words));
    const { writeUps } = store.get().saved;
    expect(writeUps[0]?.what).toBe('');
    expect(writeUps[1]).toMatchObject({ ...words, ticket: ticket.id, round: 'guided' });
  });
});

describe('saves from earlier versions', () => {
  it('still reads version 1', () => {
    const saved = read(version1);
    expect(saved.version).toBe(2);
    expect(saved.runs).toHaveLength(1);
    expect(saved.writeUps[0]?.what).toBe('The name still pointed at the old server.');
  });

  it('loads what session 3 saved with nothing lost', () => {
    const old = JSON.parse(session3);
    const { version, ...rest } = read(session3);
    expect(version).toBe(2);
    expect({ version: 1, ...rest }).toEqual(old);
  });

  // The world has changed shape since then, so the run is played again on today's ticket.
  it('picks up the run session 3 left unfinished, and it can be finished', () => {
    const [old] = Object.values(read(session3).current);
    const now = old && tickets.find(({ id }) => id === old.ticket);
    if (!old || !now) throw new Error('the sample has an unfinished run');
    expect(fits(now, old)).toBe(false);

    const run = catchUp(now, old);
    if (!run) throw new Error('it couldn’t be brought up to date');
    expect(fits(now, run)).toBe(true);
    expect(run).toMatchObject({ cause: old.cause, round: old.round, stage: old.stage });
    const notes = run.notes.map(({ fact }) => fact);
    expect(notes).toEqual(expect.arrayContaining(old.notes.map(({ fact }) => fact)));
    expect(run.fixes).toEqual(old.fixes);

    const cause = causeOf(now, run.cause);
    const path = cause.path.map(
      (move): Event =>
        'check' in move
          ? { do: 'act', action: checkOf(now, move.check).action }
          : { do: 'mark', step: move.mark, as: move.as },
    );
    const last = [
      ...path,
      { do: 'name', cause: cause.id, proof: cause.provenBy[0] ?? [] } as const,
      ...(cause.solvedBy[0] ?? []).map((fix) => ({ do: 'fix', fix }) as const),
      ...now.goal.map(({ action }) => ({ do: 'act', action }) as const),
      { do: 'close' } as const,
    ].reduce((all, event) => play(now, all, event), run);
    expect(last.closed).toBe(true);
  });
});

describe('moving to another browser', () => {
  it('gives back exactly what was there after a copy, a clear and a load', () => {
    const storage = memory({ 'job-prepper': session3 });
    const store = createStore(() => storage);
    store.update(finish(play(ticket, run, { do: 'hint' }), '2026-03-09T13:00:00.000Z'));
    const { saved } = store.get();
    const copy = store.copy();

    store.clear();
    expect(storage.length).toBe(0);
    expect(store.get().saved).toEqual(read('{"version":2}'));

    store.update(() => read(copy));
    expect(store.get().saved).toEqual(saved);
    expect(createStore(() => storage).get().saved).toEqual(saved);
  });

  it.each([
    'not even JSON',
    '{"version":2,"runs":[{"ticket":"a"}]}',
    '{"version":2,"runs":[{"ticket":"a","cause":"b","round":"solo","at":"soon"}]}',
    '{"version":2,"writeUps":[{"ticket":"a","round":"solo","at":"2026-03-09"}]}',
    '{"version":2,"current":{"a":{"ticket":"a"}}}',
    '{"version":2,"current":[]}',
    '{"version":2,"settings":null}',
    '{"version":2,"network":{"call-1":true}}',
  ])('refuses a file no screen could show: %s', (text) => {
    expect(() => read(text)).toThrow();
  });
});

describe('the network', () => {
  it('keeps a finished call, and the first time it was done alone', () => {
    const storage = memory({ 'job-prepper': session3 });
    const store = createStore(() => storage);
    const before = store.get().saved;
    store.update(keepCall('call-1', '2026-03-09T09:00:00.000Z', true));
    expect(createStore(() => storage).get().saved).toEqual({
      ...before,
      network: { 'call-1': { at: '2026-03-09T09:00:00.000Z', helped: true } },
    });
    store.update(keepCall('call-1', '2026-03-10T09:00:00.000Z', false));
    store.update(keepCall('call-1', '2026-03-11T09:00:00.000Z', true));
    expect(store.get().saved.network).toEqual({
      'call-1': { at: '2026-03-10T09:00:00.000Z', helped: false },
    });
  });
});

describe('a mixed shift', () => {
  const three = ['site-wont-open', 'blank-projector', 'cant-connect-from-home'].map((id) => {
    const ticket = tickets.find((each) => each.id === id);
    const cause = ticket?.causes[0]?.id;
    if (!ticket || !cause) throw new Error(`${id} has gone`);
    return { ticket, cause, round: 'hints' as const };
  });
  const shift = begin(three, '2026-03-09T09:00:00.000Z');

  it('is there again after a reload, apart from the unfinished rounds', () => {
    const storage = memory();
    const store = createStore(() => storage);
    store.update(keep(run));
    const hinted = work(ticket, shift, { do: 'hint' });
    store.update(keepShift(hinted));
    const { saved } = createStore(() => storage).get();
    expect(saved.shift).toEqual(hinted);
    expect(saved.current).toEqual({ [ticket.id]: run });
  });

  it('puts each call with the finished runs, and the shift with the past ones', () => {
    const store = createStore(() => memory());
    store.update(keep(run)); // the same ticket, half played on its own
    store.update(keepShift(shift));
    const order = [];
    for (const [i, call] of shift.calls.entries()) {
      store.update(finishShift([])); // too early, so it does nothing
      expect(store.get().saved.shifts).toBeUndefined();
      if (call.run) store.update(finishCall(call.run, `2026-03-09T1${i}:00:00.000Z`));
      order.push({ ticket: call.ticket, cause: call.cause });
    }
    const { shift: done, runs, writeUps, current } = store.get().saved;
    expect(done && over(done)).toBe(true);
    expect(runs.map((each) => [each.ticket, each.shift])).toEqual(
      three.map(({ ticket }) => [ticket.id, true]),
    );
    expect(writeUps).toHaveLength(3);
    expect(current).toEqual({ [ticket.id]: run });

    store.update(finishShift(order));
    expect(store.get().saved.shift).toBeUndefined();
    expect(store.get().saved.shifts).toEqual([{ at: shift.at, order, words: '' }]);
  });

  it('loads what session 13 saved, with its shift and nothing lost', () => {
    expect(read(session13)).toEqual(JSON.parse(session13));
    const { shift } = read(session13);
    for (const { ticket: id, run } of shift?.calls ?? []) {
      const now = tickets.find((each) => each.id === id);
      expect(now, id).toBeDefined();
      if (now && run) expect(fits(now, run) || catchUp(now, run)).toBeTruthy();
    }
  });

  it.each([
    '{"version":2,"shift":{}}',
    '{"version":2,"shift":{"at":"a","words":"","calls":[{"run":{}}],"spans":[]}}',
    '{"version":2,"shift":null}',
    '{"version":2,"shifts":[{"at":"a"}]}',
  ])('refuses one no screen could show: %s', (text) => {
    expect(() => read(text)).toThrow();
  });
});

describe('when saving goes wrong', () => {
  it.each(['{ broken', '[]', 'null', '{"version":99}', '{"version":1,"runs":4}'])(
    'keeps a copy of data it can’t read: %s',
    (text) => {
      const storage = memory({ 'job-prepper': text });
      const store = createStore(() => storage);
      expect(store.get().trouble).toBe('unreadable');
      store.update(keep(run));
      expect(store.damaged()).toEqual([text]);
    },
  );

  it('keeps each unreadable record once, and never one over another', () => {
    const storage = memory({ 'job-prepper': 'first' });
    createStore(() => storage);
    createStore(() => storage);
    storage.setItem('job-prepper', 'second');
    const store = createStore(() => storage);
    expect(store.damaged()).toEqual(['first', 'second']);
    store.clear();
    expect(store.damaged()).toEqual([]);
    expect(store.get().trouble).toBeNull();
  });

  it('never saves over the only copy of a record it can’t read', () => {
    const storage = memory({ 'job-prepper': 'precious' });
    const full = {
      ...storage,
      setItem: (key: string, value: string) => {
        if (key !== 'job-prepper') throw new Error('full');
        storage.setItem(key, value);
      },
    };
    const store = createStore(() => full);
    store.update(keep(run));
    expect(store.get().trouble).toBe('not-saved');
    expect(storage.getItem('job-prepper')).toBe('precious');
  });

  it('works without storage, and says so', () => {
    const store = createStore(() => {
      throw new Error('blocked');
    });
    expect(store.get().trouble).toBe('not-saved');
    store.update(keep(run));
    expect(store.get().saved.current[ticket.id]).toEqual(run);
    expect(store.get().trouble).toBe('not-saved');
  });
});
