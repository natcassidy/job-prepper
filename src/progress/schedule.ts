import type { Round, Ticket } from '../engine/contract';
import type { Finished } from './store';

/**
 * Which round of a ticket comes next, and with which cause. After the three rounds it's On your own
 * again, with the cause seen longest ago. Session 7 decides when.
 */
export function nextRun(ticket: Ticket, runs: Finished[]): { cause: string; round: Round } {
  const mine = runs.filter((run) => run.ticket === ticket.id);
  const has = (round: Round) => mine.some((run) => run.round === round);
  const round: Round = !has('guided') ? 'guided' : !has('hints') ? 'hints' : 'solo';

  const own = ticket.causes.find((cause) => cause.round === round);
  if (own && !has(round)) return { cause: own.id, round };

  const lastSeen = (cause: string) => mine.findLastIndex((run) => run.cause === cause);
  const [oldest] = [...ticket.causes].sort((a, b) => lastSeen(a.id) - lastSeen(b.id));
  return { cause: oldest?.id ?? '', round };
}

export const roundNames: Record<Round, string> = {
  guided: 'Guided',
  hints: 'With hints',
  solo: 'On your own',
};
