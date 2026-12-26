import { describe, expect, it } from 'vitest';
import { start } from '../engine/run';
import { cards } from '../tickets';
import { ticket } from '../tickets/site-wont-open';
import { draw, opener } from './draw';
import { nextRun, standing } from './schedule';
import type { Finished } from './store';

const at = '2026-03-09T09:00:00.000Z';

/** Finished rounds, one a day, in the order given: a ticket and which of its causes. */
function played(...rounds: [string, number][]): Finished[] {
  return rounds.map(([id, n], day) => {
    const { id: cause = '', round = 'guided' } =
      cards.find((card) => card.id === id)?.causes[n] ?? {};
    const at = new Date(2026, 1, day + 1, 12).toISOString();
    return { ticket: id, cause, round, at, helped: false, wrong: 0 };
  });
}
const drawn = (runs: Finished[], current = {}) => draw(cards, { current, runs }, at);

const three = played(['site-wont-open', 0], ['blank-projector', 0], ['cant-connect-from-home', 0]);

describe('when a shift opens', () => {
  it('takes three finished tickets from three callers', () => {
    expect(drawn([])).toBeNull();
    expect(drawn(three.slice(0, 2))).toBeNull();
    expect(opener(cards, { runs: three })).toEqual([]);
  });

  it('doesn’t put two calls about one thing side by side', () => {
    // Two of these are about the learning site.
    const runs = played(['site-wont-open', 0], ['login-error', 0], ['blank-projector', 0]);
    expect(drawn(runs)).toBeNull();
  });

  it('says which tickets would open it, and no more than it takes', () => {
    const missing = (...rounds: [string, number][]) => opener(cards, { runs: played(...rounds) });
    expect(missing()).toHaveLength(3);
    expect(missing(['site-wont-open', 0], ['blank-projector', 0])).toHaveLength(1);
    // Two in one room count as one, so there are still two to go.
    const room = missing(['blank-projector', 0], ['pc-wont-let-me-in', 0]);
    expect(room).toHaveLength(2);
    const runs = [
      ...played(['blank-projector', 0], ['pc-wont-let-me-in', 0]),
      ...played(...room.map(({ id }): [string, number] => [id, 0])),
    ];
    expect(drawn(runs)).not.toBeNull();
  });

  it('works by the fourth ticket, whatever the order', () => {
    const order = ['site-wont-open', 'cant-connect-from-home', 'blank-projector', 'login-error'];
    expect(drawn(played(...order.map((id): [string, number] => [id, 0])))).not.toBeNull();
  });
});

describe('what’s in it', () => {
  it('has only causes they’ve met, with hints until every round is done', () => {
    for (const { ticket: id, cause, round } of drawn(three) ?? []) {
      expect(three).toContainEqual(expect.objectContaining({ ticket: id, cause }));
      expect(round).toBe('hints');
    }
  });

  it('takes the cause seen longest ago, on your own once every round is done', () => {
    const runs = [
      ...three,
      ...played(['site-wont-open', 1], ['site-wont-open', 2], ['site-wont-open', 0]),
    ];
    const site = drawn(runs)?.find((each) => each.ticket === 'site-wont-open');
    const second = cards.find(({ id }) => id === 'site-wont-open')?.causes[1]?.id;
    expect(site).toEqual({ ticket: 'site-wont-open', cause: second, round: 'solo' });
  });

  it('mixes the groups, and three callers about three things', () => {
    const everything = played(...cards.map(({ id }): [string, number] => [id, 0]));
    const found = (drawn(everything) ?? []).map(({ ticket: id }) =>
      cards.find((card) => card.id === id),
    );
    expect(new Set(found.map((card) => card?.group)).size).toBe(3);
    expect(new Set(found.map((card) => card?.caller.name)).size).toBe(3);
    expect(new Set(found.map((card) => card?.shift.place)).size).toBe(3);
  });

  it('would rather not take a ticket that’s half played already', () => {
    const everything = played(...cards.map(({ id }): [string, number] => [id, 0]));
    const [first] = drawn(everything) ?? [];
    const current = { [first?.ticket ?? '']: start(ticket, 'old-record', 'hints') };
    expect(drawn(everything, current)?.map((each) => each.ticket)).not.toContain(first?.ticket);
  });

  it('comes in an order that changes from shift to shift', () => {
    const orders = [0, 1, 2, 3, 4, 5].map((second) =>
      draw(cards, { current: {}, runs: three }, `2026-03-09T09:00:0${second}.000Z`)
        ?.map(({ ticket: id }) => id)
        .join(),
    );
    expect(new Set(orders).size).toBe(6);
  });
});

describe('what a shift does to the schedule', () => {
  const card = cards.find(({ id }) => id === 'site-wont-open') ?? cards[0];
  if (!card) throw new Error('there are no tickets');

  it('leaves the next round where it was', () => {
    const before = nextRun(card, three);
    const extra = { ...three[0], round: 'hints', shift: true } as Finished;
    expect(nextRun(card, [...three, extra])).toEqual(before);
    expect(standing(card, [...three, extra]).due).toBe(standing(card, three).due);
  });

  it('counts as a review once every round is done', () => {
    const all = played(['site-wont-open', 0], ['site-wont-open', 1], ['site-wont-open', 2]);
    const last = all.at(-1) as Finished;
    const review = { ...last, at: new Date(2026, 2, 20, 12).toISOString(), shift: true } as const;
    expect(standing(card, [...all, review]).due).toBeGreaterThan(standing(card, all).due ?? 0);
  });
});
