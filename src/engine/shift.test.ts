import { describe, expect, it } from 'vitest';
import { ticket as app } from '../tickets/app-died-overnight';
import { ticket as projector } from '../tickets/blank-projector';
import { ticket as folder } from '../tickets/missing-folder';
import type { Stuck, Ticket } from './contract';
import { causeOf, checkOf, type Event } from './run';
import {
  begin,
  callOf,
  chasing,
  judge,
  minute,
  over,
  type Shift,
  stateOf,
  took,
  work,
} from './shift';

// SPOILERS: this works two tickets to the end.

const calls: [Ticket, string][] = [
  [folder, 'moved'],
  [app, 'account-expired'],
  [projector, 'panel-input'],
];
const fresh = begin(
  calls.map(([ticket, cause]) => ({ ticket, cause, round: 'solo' })),
  '2026-03-09T09:00:00.000Z',
);

const doing = (shift: Shift, ticket: Ticket, ...events: Event[]) =>
  events.reduce((each, event) => work(ticket, each, event), shift);
const check = (ticket: Ticket, id: string): Event => ({
  do: 'act',
  action: checkOf(ticket, id).action,
});

/** Works one call as far as its fix, by way of the worked example, and proves it. */
function solve(shift: Shift, ticket: Ticket): Shift {
  const cause = causeOf(ticket, callOf(shift, ticket.id)?.cause ?? '');
  return doing(
    shift,
    ticket,
    ...cause.path.map((move): Event => {
      if ('ask' in move) return { do: 'ask', question: move.ask };
      if ('check' in move) return check(ticket, move.check);
      return { do: 'mark', step: move.mark, as: move.as };
    }),
    { do: 'name', cause: cause.id, proof: cause.provenBy[0] ?? [] },
    ...(cause.solvedBy[0] ?? []).map((fix): Event => ({ do: 'fix', fix })),
    ...ticket.goal.map(({ action }): Event => ({ do: 'act', action })),
  );
}

describe('one clock for three calls', () => {
  it('stands still for a question', () => {
    const asked = doing(fresh, folder, { do: 'ask', question: folder.questions[0]?.id ?? '' });
    expect(minute(asked)).toBe(0);
    expect(callOf(asked, folder.id)?.began).toBeUndefined();
    expect(callOf(asked, folder.id)?.touched).toBe(0);
  });

  it('takes a minute for a look and two for a change, and nothing for a mistake in typing', () => {
    const looked = doing(fresh, app, check(app, 'app-log'));
    expect(minute(looked)).toBe(1);
    const mistyped = doing(looked, app, {
      do: 'act',
      action: { do: 'run', on: 'app01', command: 'Get-Servise' },
      typed: true,
    });
    expect(minute(mistyped)).toBe(1);
    const log = callOf(solve(fresh, app), app.id)?.run?.log ?? [];
    const changes = log.filter(({ reply }) => reply.is === 'fixed');
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.map((entry) => took(app, entry))).toEqual(changes.map(() => 2));
  });

  it('counts the minutes on one call against the class that waits on another', () => {
    const later = doing(fresh, app, check(app, 'app-log'), check(app, 'app-log'));
    const before = stateOf(projector, callOf(fresh, projector.id) as Shift['calls'][number]);
    expect(before).toEqual({ is: 'waiting' });
    const asked = doing(later, projector, {
      do: 'ask',
      question: projector.questions[0]?.id ?? '',
    });
    const now = stateOf(projector, callOf(asked, projector.id) as Shift['calls'][number]);
    expect(now).toEqual({ is: 'heard', left: 10 - minute(later) });
  });

  it('makes one stretch of the minutes spent on one call in a row', () => {
    const shift = doing(
      doing(fresh, app, check(app, 'app-log'), check(app, 'app-log')),
      folder,
      check(folder, folder.steps[0]?.checks[0]?.id ?? ''),
    );
    expect(shift.spans).toEqual([
      { ticket: app.id, from: 0, to: 2 },
      { ticket: folder.id, from: 2, to: 3 },
    ]);
  });

  it('leaves the class clock alone once the class has started', () => {
    const going = solve(fresh, projector);
    const left = callOf(going, projector.id)?.left;
    const after = doing(going, app, check(app, 'app-log'), check(app, 'app-log'));
    expect(callOf(after, projector.id)?.run?.elsewhere).toBeUndefined();
    expect(callOf(after, projector.id)?.left).toBe(left);
  });
});

describe('callers who wait', () => {
  const looks = (n: number) => Array.from({ length: n }, () => check(app, 'app-log'));

  it('try again after eight minutes without a word, and stop once they’ve heard something', () => {
    const almost = doing(fresh, app, ...looks(7));
    expect(chasing(almost, callOf(almost, folder.id) as Shift['calls'][number])).toBe(false);
    const late = doing(almost, app, ...looks(1));
    expect(chasing(late, callOf(late, folder.id) as Shift['calls'][number])).toBe(true);
    const answered = doing(late, folder, {
      do: 'ask',
      question: folder.questions[0]?.id ?? '',
    });
    expect(chasing(answered, callOf(answered, folder.id) as Shift['calls'][number])).toBe(false);
  });

  it('don’t call when people can work again', () => {
    const solved = doing(solve(fresh, folder), app, ...looks(9));
    expect(chasing(solved, callOf(solved, folder.id) as Shift['calls'][number])).toBe(false);
  });
});

describe('how far a call has got', () => {
  const state = (shift: Shift, ticket: Ticket) =>
    stateOf(ticket, callOf(shift, ticket.id) as Shift['calls'][number]).is;

  it('goes from waiting to closed', () => {
    expect(state(fresh, folder)).toBe('waiting');
    const asked = doing(fresh, folder, { do: 'ask', question: folder.questions[0]?.id ?? '' });
    expect(state(asked, folder)).toBe('heard');
    const looked = doing(asked, folder, check(folder, folder.steps[0]?.checks[0]?.id ?? ''));
    expect(state(looked, folder)).toBe('begun');
    const solved = solve(fresh, folder);
    expect(state(solved, folder)).toBe('going');
    expect(state(doing(solved, folder, { do: 'close' }), folder)).toBe('closed');
  });

  it('is over when all three are written up', () => {
    expect(over(fresh)).toBe(false);
    expect(over({ ...fresh, calls: fresh.calls.map((call) => ({ ...call, run: null })) })).toBe(
      true,
    );
  });
});

describe('the look back', () => {
  /** A finished shift: each call with how many are stuck, how soon it matters, and its minutes. */
  function judged(...rows: [Stuck['many'], number, number][]) {
    let from = 0;
    const stuck: Record<string, Stuck> = {};
    const shift: Shift = { ...fresh, calls: [], spans: [] };
    for (const [i, [many, by, minutes]] of rows.entries()) {
      const ticket = `call-${i + 1}`;
      stuck[ticket] = { many, by, says: '' };
      shift.calls.push({ ticket, cause: '', run: null, began: from });
      shift.spans.push({ ticket, from, to: from + minutes });
      from += minutes;
    }
    const { order, ours, waited, either } = judge(
      shift,
      ({ ticket }) => stuck[ticket] ?? { many: 'one', by: 0, says: '' },
    );
    const id = ({ call }: { call: { ticket: string } }) => call.ticket;
    return {
      order: order.map(id),
      ours: ours.map(id),
      waited: waited.map(({ sooner, than, minutes }) => [id(sooner), id(than), minutes]),
      either: either.map((pair) => pair.map(id)),
    };
  }

  it('puts everyone at once before a few who have time', () => {
    const { order, ours, waited } = judged(['some', 4000, 9], ['everyone', 0, 5], ['some', 10, 4]);
    expect(order).toEqual(['call-1', 'call-2', 'call-3']);
    expect(ours).toEqual(['call-2', 'call-3', 'call-1']);
    expect(waited).toEqual([
      ['call-2', 'call-1', 9],
      ['call-3', 'call-1', 9],
    ]);
  });

  it('takes either order when it’s close', () => {
    const { waited, either } = judged(['some', 10, 5], ['everyone', 0, 5], ['one', 4000, 5]);
    expect(waited).toEqual([]);
    expect(either).toEqual([['call-2', 'call-1']]);
  });

  it('says nothing about a minute or two', () => {
    expect(judged(['one', 0, 2], ['everyone', 0, 5], ['some', 10, 5]).waited).toEqual([]);
  });

  it('counts only the minutes before they turned to the pressing one', () => {
    const shift: Shift = {
      ...fresh,
      calls: [
        { ticket: 'small', cause: '', run: null, began: 0 },
        { ticket: 'big', cause: '', run: null, began: 4 },
      ],
      spans: [
        { ticket: 'small', from: 0, to: 4 },
        { ticket: 'big', from: 4, to: 9 },
        { ticket: 'small', from: 9, to: 20 },
      ],
    };
    const { waited } = judge(shift, ({ ticket }) =>
      ticket === 'big' ? { many: 'everyone', by: 0, says: '' } : { many: 'one', by: 0, says: '' },
    );
    expect(waited.map(({ minutes }) => minutes)).toEqual([4]);
  });
});
