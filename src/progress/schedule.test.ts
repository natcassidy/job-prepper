import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Group, Round, Ticket } from '../engine/contract';
import { type Run, start } from '../engine/run';
import { tickets } from '../tickets/shared/all';
import { ticket } from '../tickets/site-wont-open';
import { dayOf, nextRun, plan, sayDay, standing } from './schedule';
import type { Finished } from './store';

/** Noon on a day in March 2026, by the learner's own clock. */
const noon = (day: number) => new Date(2026, 2, day, 12);
const march = (day: number) => dayOf(noon(day));

const [causeA, causeB, causeC] = ticket.causes.map(({ id }) => id) as [string, string, string];

function done(day: number, round: Round, more: Partial<Finished> = {}): Finished {
  const cause = { guided: causeA, hints: causeB, solo: causeC }[round];
  const at = noon(day).toISOString();
  return { ticket: ticket.id, cause, round, at, helped: false, wrong: 0, ...more };
}

/** The first two rounds, on days 1 and 2. */
const learned = [done(1, 'guided'), done(2, 'hints')];

function made(id: string, number: number, group: Group = 'reach'): Ticket {
  return { ...ticket, id, number, group };
}

describe('which round comes next', () => {
  it.each(tickets)('fades the help with a different cause each time: $title', (each) => {
    const runs: Finished[] = [];
    const play = () => {
      const next = nextRun(each, runs);
      runs.push(done(1, next.round, { ticket: each.id, cause: next.cause }));
      return next;
    };
    const order = [play(), play(), play()];
    expect(order.map(({ round }) => round)).toEqual(['guided', 'hints', 'solo']);
    expect(new Set(order.map(({ cause }) => cause)).size).toBe(3);
    expect(order.some(({ again }) => again)).toBe(false);

    // Then on your own, going round the causes from the one seen longest ago.
    expect(play()).toEqual({ round: 'solo', cause: order[0]?.cause, again: true });
    expect(play()).toEqual({ round: 'solo', cause: order[1]?.cause, again: true });
  });

  it('ignores other tickets', () => {
    expect(nextRun(ticket, [done(1, 'guided', { ticket: 'another' })]).round).toBe('guided');
  });
});

describe('when a ticket comes back', () => {
  const back = (...runs: Finished[]) => standing(ticket, runs).due;

  it('has no date until a round is finished', () => {
    expect(back()).toBeNull();
  });

  it('is the next day after Guided, and two days after With hints', () => {
    expect(back(done(1, 'guided'))).toBe(march(2));
    expect(back(...learned)).toBe(march(4));
  });

  it('is 7, then 21, then 60 days after a run done alone', () => {
    const alone = [done(4, 'solo')];
    expect(back(...learned, ...alone)).toBe(march(11));
    alone.push(done(11, 'solo'));
    expect(back(...learned, ...alone)).toBe(march(32));
    alone.push(done(32, 'solo'));
    expect(back(...learned, ...alone)).toBe(march(92));
    alone.push(done(95, 'solo'));
    expect(back(...learned, ...alone)).toBe(march(155));
  });

  it('is two days after a run with a hint or two wrong causes, and the reviews start over', () => {
    const alone = [done(4, 'solo'), done(11, 'solo')];
    expect(back(...learned, ...alone, done(32, 'solo', { helped: true }))).toBe(march(34));
    expect(back(...learned, ...alone, done(32, 'solo', { wrong: 2 }))).toBe(march(34));
    expect(back(...learned, ...alone, done(32, 'solo', { wrong: 1 }))).toBe(march(92));
    const lapse = done(32, 'solo', { wrong: 2 });
    expect(back(...learned, ...alone, lapse, done(34, 'solo'))).toBe(march(41));
  });

  it('doesn’t wait longer for a review that was done early', () => {
    expect(back(...learned, done(4, 'solo'), done(5, 'solo'))).toBe(march(12));
    expect(back(...learned, done(4, 'solo'), done(5, 'solo'), done(12, 'solo'))).toBe(march(33));
  });
});

describe('the status of a ticket', () => {
  const status = (...runs: Finished[]) => standing(ticket, runs).status;

  it('goes by the latest run on your own', () => {
    expect(status()).toBe('Not started');
    expect(status(done(1, 'guided'))).toBe('Done with help');
    expect(status(...learned)).toBe('Done with help');
    expect(status(...learned, done(4, 'solo', { helped: true }))).toBe('Done with help');
    expect(status(...learned, done(4, 'solo', { helped: true }), done(6, 'solo'))).toBe(
      'Done alone',
    );
    expect(status(...learned, done(4, 'solo'), done(11, 'solo', { helped: true }))).toBe(
      'Done with help',
    );
  });
});

describe('what Today offers', () => {
  const offered = (all: Ticket[], runs: Finished[], day: number, current = {}) => {
    const { first, waiting, early } = plan(all, { current, runs }, march(day));
    return {
      first: first && [first.ticket.id, first.reason],
      waiting: waiting.map((each) => each.ticket.id),
      early: early?.ticket.id ?? null,
    };
  };
  const three = [made('a', 1), made('b', 2), made('room', 3, 'classroom')];
  const run = (id: string, day: number, round: Round = 'guided', more = {}) =>
    done(day, round, { ticket: id, ...more });

  it('is the first ticket on a first visit', () => {
    expect(offered(three, [], 1)).toEqual({ first: ['a', 'new'], waiting: [], early: null });
  });

  it('is an unfinished run before anything else', () => {
    const current: Record<string, Run> = { b: start(ticket, causeA, 'guided') };
    expect(offered(three, [run('a', 1)], 9, current)).toEqual({
      first: ['b', 'unfinished'],
      waiting: ['a'],
      early: null,
    });
  });

  it('is a ticket two days overdue before a new one, and a new one before that', () => {
    expect(offered(three, [run('a', 1)], 3).first).toEqual(['room', 'new']);
    expect(offered(three, [run('a', 1)], 4)).toEqual({
      first: ['a', 'due'],
      waiting: [],
      early: null,
    });
  });

  it('is never a fourth ticket while three are part way through', () => {
    const four = [...three, made('d', 4)];
    const begun = [run('a', 5), run('b', 5), run('room', 5)];
    expect(offered(four, begun, 6).first).toEqual(['a', 'due']); // it was the classroom last
    // One that's only waiting for its review isn't part way through.
    const through = [run('a', 1, 'hints'), run('a', 2, 'solo'), ...begun];
    expect(offered(four, through, 6).first).toEqual(['d', 'new']);
  });

  it('changes sides between servers and the classroom when it can', () => {
    expect(offered(three, [run('a', 1)], 1).first).toEqual(['room', 'new']);
    const begun = [run('a', 5), run('room', 5), run('b', 5)];
    expect(offered(three, begun, 6).first).toEqual(['room', 'due']);
  });

  it('takes the one that’s been due longest, and lists the others in order', () => {
    const begun = [run('b', 3), run('room', 1), run('a', 5)];
    expect(offered(three, begun, 9)).toEqual({
      first: ['room', 'due'],
      waiting: ['b', 'a'],
      early: null,
    });
  });

  it('says nothing is due, and offers something to do anyway', () => {
    const begun = [run('a', 5), run('b', 5), run('room', 5)];
    expect(offered(three, begun, 5)).toEqual({ first: ['a', 'early'], waiting: [], early: 'b' });
    // With too many begun for a new one, it's still offered as something to do today.
    const four = [...three, made('d', 4)];
    expect(offered(four, begun, 5)).toEqual({ first: ['d', 'early'], waiting: [], early: 'a' });
  });

  it('brings each of three tickets back three days later, with one run a day', () => {
    const runs: Finished[] = [];
    const days: Record<string, number[]> = {};
    for (let day = 1; day <= 9; day++) {
      const { first } = plan(three, { current: {}, runs }, march(day));
      if (!first) throw new Error('nothing to do');
      expect(first.reason, `day ${day}`).not.toBe('early');
      const { cause, round } = first.next;
      runs.push(run(first.ticket.id, day, round, { cause }));
      days[first.ticket.id] = [...(days[first.ticket.id] ?? []), day];
    }
    expect(Object.values(days)).toEqual([
      [1, 4, 7],
      [2, 5, 8],
      [3, 6, 9],
    ]);
  });

  it('keeps up with twelve tickets at one run a day, even when some need help', () => {
    const twelve = Array.from({ length: 12 }, (_, i) =>
      made(`t${i}`, i + 1, i % 3 === 2 ? 'classroom' : 'reach'),
    );
    const runs: Finished[] = [];
    for (let day = 1; day <= 120; day++) {
      const { first } = plan(twelve, { current: {}, runs }, march(day));
      if (!first || first.reason === 'early') continue;
      const { cause, round } = first.next;
      expect(march(day) - (first.due ?? march(day)), `day ${day}`).toBeLessThanOrEqual(4);
      runs.push(run(first.ticket.id, day, round, { cause, helped: runs.length % 4 === 0 }));
    }
    expect(new Set(runs.map((each) => each.ticket)).size).toBe(12);
  });
});

describe('days', () => {
  afterEach(() => void vi.unstubAllEnvs());

  it.each(['America/Toronto', 'Asia/Tokyo', 'Pacific/Auckland', 'America/St_Johns', 'UTC'])(
    'change at midnight on the learner’s own clock: %s',
    (tz) => {
      vi.stubEnv('TZ', tz);
      const late = new Date(2026, 2, 9, 23, 59, 59);
      const early = new Date(2026, 2, 10, 0, 0, 1);
      expect(dayOf(early) - dayOf(late)).toBe(1);
      expect(dayOf(late)).toBe(dayOf(new Date(2026, 2, 9, 0, 0, 1)));
    },
  );

  it('are still one day each when the clocks change', () => {
    vi.stubEnv('TZ', 'America/Toronto');
    // 23 hours long on March 8, 2026, and 25 on November 1.
    for (const [month, day] of [
      [2, 8],
      [10, 1],
    ] as const) {
      const on = (d: number, hour: number) => dayOf(new Date(2026, month, d, hour, 30));
      expect(on(day, 0) - on(day - 1, 23)).toBe(1);
      expect(on(day, 23) - on(day, 0)).toBe(0);
      expect(on(day + 1, 0) - on(day, 23)).toBe(1);
    }
    // A guided run finished late the evening before the clocks change is still due the next day.
    const at = new Date(2026, 2, 7, 23, 50).toISOString();
    expect(standing(ticket, [done(1, 'guided', { at })]).due).toBe(dayOf(new Date(2026, 2, 8, 9)));
  });

  it('cross into a new year and a leap day', () => {
    expect(dayOf(new Date(2027, 0, 1)) - dayOf(new Date(2026, 11, 31))).toBe(1);
    expect(dayOf(new Date(2028, 2, 1)) - dayOf(new Date(2028, 1, 28))).toBe(2);
  });

  it('are said the way people say them', () => {
    const today = march(9); // a Monday
    expect(sayDay(today, today)).toBe('today');
    expect(sayDay(today + 1, today)).toBe('tomorrow');
    expect(sayDay(today - 1, today)).toBe('yesterday');
    expect(sayDay(today + 3, today)).toBe('Thursday');
    expect(sayDay(today + 7, today)).toBe('March 16');
  });
});
