import type { TicketCard } from '../engine/contract';
import type { Run } from '../engine/run';
import { nextRun } from './schedule';
import type { Finished } from './store';

/** What a mixed shift would hold, worked out from the finished runs. */
export interface Drawn {
  ticket: string;
  cause: string;
  round: Run['round'];
}

const size = 3;

/**
 * Three calls for a shift, or null while there aren't three that go together. They come from three
 * people, about three different things, all met before. Of the sets that fit, it takes the one from the
 * most groups, then the furthest along, then the one seen longest ago.
 */
export function draw(
  tickets: TicketCard[],
  saved: { current: Record<string, Run>; runs: Finished[] },
  at: string,
): Drawn[] | null {
  const lastSeen = (id: string) => saved.runs.findLastIndex((run) => run.ticket === id);
  const met = tickets.filter(({ id }) => lastSeen(id) >= 0);
  const further = (ticket: TicketCard) => (nextRun(ticket, saved.runs).again ? 1 : 0);
  const free = (ticket: TicketCard) => (saved.current[ticket.id] ? 0 : 1);
  const sum = (set: TicketCard[], of: (ticket: TicketCard) => number) =>
    set.reduce((total, each) => total + of(each), 0);
  const worth = (set: TicketCard[]) => [
    new Set(set.map(({ group }) => group)).size,
    sum(set, free),
    sum(set, further),
    -sum(set, ({ id }) => lastSeen(id)),
  ];

  let best: TicketCard[] | null = null;
  for (const set of threes(met)) {
    if (!apart(set)) continue;
    if (!best || compare(worth(set), worth(best)) > 0) best = set;
  }
  return (
    best &&
    shuffled(best, at).map((ticket) => ({ ticket: ticket.id, ...cause(ticket, saved.runs) }))
  );
}

/** Three people, about three different things. */
function apart(set: TicketCard[]): boolean {
  const all = (of: (ticket: TicketCard) => string) => new Set(set.map(of)).size === size;
  return all(({ caller }) => caller.name) && all(({ shift }) => shift.place);
}

/** What to finish before a shift can open: as few tickets as possible. None once it's open. */
export function opener(tickets: TicketCard[], saved: { runs: Finished[] }): TicketCard[] {
  const isMet = ({ id }: TicketCard) => saved.runs.some((run) => run.ticket === id);
  let fewest: TicketCard[] = tickets;
  for (const set of threes(tickets)) {
    const missing = set.filter((ticket) => !isMet(ticket));
    if (missing.length < fewest.length && apart(set)) fewest = missing;
  }
  return fewest;
}

/**
 * Only a cause they've met, and the one seen longest ago. A new one would give away a round that's
 * still to come.
 */
function cause(ticket: TicketCard, runs: Finished[]): Pick<Drawn, 'cause' | 'round'> {
  const lastSeen = (id: string) =>
    runs.findLastIndex((run) => run.ticket === ticket.id && run.cause === id);
  const [oldest] = ticket.causes
    .filter(({ id }) => lastSeen(id) >= 0)
    .sort((a, b) => lastSeen(a.id) - lastSeen(b.id));
  const { again } = nextRun(ticket, runs);
  return { cause: oldest?.id ?? ticket.causes[0]?.id ?? '', round: again ? 'solo' : 'hints' };
}

function* threes<T>(all: T[]): Generator<T[]> {
  for (const [i, a] of all.entries()) {
    for (const [j, b] of all.slice(i + 1).entries()) {
      for (const c of all.slice(i + j + 2)) yield [a, b, c];
    }
  }
}

function compare(a: number[], b: number[]): number {
  const at = a.findIndex((each, i) => each !== b[i]);
  return at < 0 ? 0 : (a[at] ?? 0) - (b[at] ?? 0);
}

/** An order that says nothing about who matters most. It goes by the second the shift began. */
function shuffled<T>([a, b, c]: T[], at: string): T[] {
  const orders = [
    [a, b, c],
    [a, c, b],
    [b, a, c],
    [b, c, a],
    [c, a, b],
    [c, b, a],
  ] as T[][];
  return orders[new Date(at).getSeconds() % orders.length] ?? [];
}
