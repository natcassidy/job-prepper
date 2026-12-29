import { describe, expect, it } from 'vitest';
import { ticket as database } from '../tickets/login-error';
import { tickets } from '../tickets/shared/all';
import { ticket } from '../tickets/site-wont-open';
import type { Ticket } from './contract';
import { hint, next } from './moves';
import { attend, readings, rightly } from './read';
import { fewest, review } from './review';
import { causeOf, checkOf, type Event, helped, known, play, type Run, start } from './run';

// SPOILERS: this plays two tickets.

const check = (id: string, of = ticket): Event => ({ do: 'act', action: checkOf(of, id).action });
const doing = (run: Run, ...events: Event[]) =>
  events.reduce((each, event) => play(ticket, each, event), run);
const guided = start(ticket, 'old-record', 'guided');
const ids = (run: Run, right: boolean, entry = 0) =>
  readings(ticket, run, entry).flatMap((each) => (each.right === right ? [each.id] : []));

describe('reading a result', () => {
  const ran = doing(guided, check('lookup'));

  it('adds nothing to the notes until the learner says what it shows', () => {
    expect(ran.log[0]?.reply).toEqual({ is: 'shown', fresh: [], asks: true });
    expect(ran.notes).toEqual(guided.notes);
    expect(ids(ran, true)).toEqual(['answer-old']);
    expect(ids(ran, false).length).toBeGreaterThan(0);
  });

  it('puts a right one in the notes, tied to the result', () => {
    const read = doing(ran, { do: 'read', entry: 0, picked: ['answer-old'] });
    expect(read.log.at(-1)?.reply).toEqual({ is: 'read', fresh: ['answer-old'] });
    expect(read.notes.at(-1)).toEqual({ fact: 'answer-old', entry: 0 });
    expect(readings(ticket, read, 0)).toEqual([]);
  });

  it('works out what follows, once both parts have been read', () => {
    const both = attend(ticket, attend(ticket, guided, check('lookup')), check('server-list'));
    expect(both.log.at(-1)?.reply).toEqual({ is: 'read', fresh: ['moved', 'sent-to-old'] });
  });

  it('takes nothing from a reading with something wrong in it, or from picking everything', () => {
    const [wrong = ''] = ids(ran, false);
    const all = doing(ran, { do: 'read', entry: 0, picked: ['answer-old', wrong] });
    expect(all.log.at(-1)?.reply.is).toBe('misread');
    expect(all.notes).toEqual(guided.notes);
    // It can be read again.
    expect(ids(all, true)).toEqual(['answer-old']);
  });

  it('says when there’s more in it, and leaves the rest to be read', () => {
    const at = start(database, 'service-off', 'hints');
    const stopped = play(database, at, check('db-service', database));
    const half = play(database, stopped, { do: 'read', entry: 0, picked: ['service-stopped'] });
    expect(half.log.at(-1)?.reply).toMatchObject({ is: 'read', more: true });
    expect(readings(database, half, 0).filter(({ right }) => right)).toHaveLength(1);
  });

  it('ignores an empty answer, and one about something that isn’t there', () => {
    expect(doing(ran, { do: 'read', entry: 0, picked: [] })).toBe(ran);
    expect(doing(ran, { do: 'read', entry: 7, picked: ['answer-old'] })).toBe(ran);
  });

  it('counts being shown where it says so as help', () => {
    expect(helped(ran)).toBe(false);
    expect(helped(doing(ran, { do: 'point', entry: 0 }))).toBe(true);
    expect(doing(guided, { do: 'point', entry: 0 })).toBe(guided);
  });

  it('is over once the cause is named, when a result is there to prove the fix', () => {
    const solved = [check('server-list'), check('lookup'), check('ask-server')].reduce(
      (run, event) => attend(ticket, run, event),
      guided,
    );
    const named = doing(solved, {
      do: 'name',
      cause: 'old-record',
      proof: ['moved', 'server-old'],
    });
    const after = doing(named, check('new-address'));
    expect(after.log.at(-1)?.reply).toEqual({ is: 'shown', fresh: ['new-open'] });
  });

  it('isn’t asked of a run from before there was any, which keeps its notes', () => {
    const { reads: _, ...old } = guided;
    const run = doing(old, check('lookup'));
    expect(known(run)).toContain('answer-old');
    expect(readings(ticket, run, 0)).toEqual([]);
  });
});

describe('what there is to choose from', () => {
  /** Every check of every ticket, in each of its faults. */
  const all = tickets.flatMap((each: Ticket) =>
    each.causes.map((cause) => ({ each, cause, name: `${each.id}, ${cause.round}` })),
  );

  it.each(all)('never offers something true as wrong: $name', ({ each, cause }) => {
    for (const { action } of each.steps.flatMap((step) => step.checks)) {
      const fresh = start(each, cause.id, cause.round);
      const run = play(each, fresh, { do: 'act', action });
      const offered = readings(each, run, 0);
      if (offered.length === 0) continue;
      const everything = each.steps
        .flatMap((step) => step.checks)
        .reduce((now, one) => attend(each, now, { do: 'act', action: one.action }), fresh);
      for (const { id, right, says } of offered) {
        expect([says, known(everything).includes(id)]).toEqual([says, right]);
      }
      const texts = offered.map(({ says }) => says);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});

describe('hints', () => {
  it('ask about a result that hasn’t been read, before anything new', () => {
    const run = doing(guided, check('lookup'));
    expect(next(ticket, run)).toEqual({ move: 'read', entry: 0 });
    expect(hint(ticket, run).says).toContain('what it told you');
  });

  it('leave alone a step that the learner has settled', () => {
    // The first step is the first on the path. Nobody who has marked it needs to go back to it.
    const online = attend(ticket, guided, check('other-site'));
    const run = doing(online, { do: 'mark', step: 'network', as: 'working' });
    expect(next(ticket, run)).toMatchObject({ move: 'check' });
    expect(next(ticket, run)).not.toMatchObject({ step: 'network' });
  });

  it('go for the rest of the proof once the broken step is found', () => {
    const found = attend(ticket, guided, check('ask-server'));
    const move = next(ticket, found);
    expect(move).toMatchObject({ move: 'check', step: 'dns' });
  });

  it.each(ticket.causes)(
    'never send anyone back to a step their notes settled: $round',
    (cause) => {
      let run = start(ticket, cause.id, cause.round);
      for (let i = 0; i < 20; i++) {
        const move = next(ticket, run);
        if (move.move !== 'check') break;
        const settled = run.notes.some(({ fact }) => {
          const { shows } = ticket.facts.find(({ id }) => id === fact) ?? {};
          return shows?.step === move.step && shows.state === 'working';
        });
        expect(settled).toBe(false);
        run = attend(ticket, run, check(move.check));
      }
    },
  );
});

describe('looking back', () => {
  it('counts the fewest checks that prove it, and not the worked example', () => {
    for (const each of tickets) {
      for (const cause of each.causes) {
        const example = cause.path.filter((move) => 'check' in move).length;
        expect(fewest(each, cause)).toBeGreaterThan(0);
        expect(fewest(each, cause)).toBeLessThanOrEqual(example);
      }
    }
  });

  it('says what a result was taken for at first, and which were never read', () => {
    const ran = doing(guided, check('lookup'));
    const [wrong = ''] = ids(ran, false);
    const run = doing(ran, { do: 'read', entry: 0, picked: [wrong] });
    const right = rightly(ticket, { ...run, log: run.log.slice(0, 1) }) as Event;
    const done = doing(run, right, check('server-list'));
    expect(review(ticket, done).lines.map(({ aside }) => aside)).toEqual([
      expect.stringMatching(/^You first read it as “/),
      'You never said what it told you.',
    ]);
    expect(causeOf(ticket, done.cause).round).toBe('guided');
  });
});
