import { expect, it } from 'vitest';
import type { Round } from '../engine/contract';
import { ticket } from '../tickets/site-wont-open';
import { nextRun } from './schedule';
import type { Finished } from './store';

const done = (cause: string, round: Round): Finished => ({
  ticket: ticket.id,
  cause,
  round,
  at: '2026-03-09T13:00:00.000Z',
  helped: false,
  wrong: 0,
});

it('fades the help over three rounds, with a different cause each time', () => {
  const runs: Finished[] = [];
  const order = [0, 1, 2].map(() => {
    const next = nextRun(ticket, runs);
    runs.push(done(next.cause, next.round));
    return next;
  });
  expect(order.map(({ round }) => round)).toEqual(['guided', 'hints', 'solo']);
  expect(new Set(order.map(({ cause }) => cause)).size).toBe(3);

  // Then on your own, going round the causes from the one seen longest ago.
  const fourth = nextRun(ticket, runs);
  expect(fourth).toEqual({ round: 'solo', cause: order[0]?.cause });
  runs.push(done(fourth.cause, fourth.round));
  expect(nextRun(ticket, runs).cause).toBe(order[1]?.cause);
});

it('ignores other tickets', () => {
  const other = { ...done('old-record', 'guided'), ticket: 'another' };
  expect(nextRun(ticket, [other]).round).toBe('guided');
});
