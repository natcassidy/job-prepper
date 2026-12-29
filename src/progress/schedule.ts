import type { Round, TicketCard } from '../engine/contract';
import type { Run } from '../engine/run';
import type { Finished } from './store';

/**
 * What to play, and when. Everything here is worked out from the finished runs and today's date, so
 * nothing about the schedule is saved. A day is a whole number: see `dayOf`.
 */

/** Days until the next round, or between reviews. */
const wait = {
  hints: 1,
  solo: 2,
  again: 2, // on your own, but with a hint or two wrong causes
  reviews: [7, 21, 60], // after the first run done alone, the second, and every one after that
};

/** A new ticket is only offered while fewer than this many are part way through their rounds. */
const mostBegun = 3;

/** This many days late, a ticket comes before anything new. */
const overdue = 2;

/**
 * The learner's own calendar day, counted from 1970. It goes by the date on their clock, so a day
 * that's 23 or 25 hours long is still one day.
 */
export function dayOf(time: Date): number {
  return Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) / 86_400_000;
}

/** Only a round on your own can be done alone or with help. Until there's one, a ticket is under way. */
export type Status = 'Not started' | 'Under way' | 'Done with help' | 'Done alone';

export interface NextRun {
  cause: string;
  round: Round;
  again?: true; // every round is done, so this one is a review
}

/** Where one ticket stands. */
export interface Standing {
  ticket: TicketCard;
  status: Status;
  next: NextRun;
  due: number | null; // the day it comes back. Null until a round is finished
}

/**
 * Which round of a ticket comes next, and with which cause. After the three rounds it's On your own
 * again, with the cause seen longest ago.
 */
export function nextRun(ticket: TicketCard, runs: Finished[]): NextRun {
  const mine = runs.filter((run) => run.ticket === ticket.id);
  const has = (round: Round) => mine.some((run) => counts(run) && run.round === round);
  const round: Round = !has('guided') ? 'guided' : !has('hints') ? 'hints' : 'solo';

  const own = ticket.causes.find((cause) => cause.round === round);
  if (own && !has(round)) return { cause: own.id, round };

  const lastSeen = (cause: string) => mine.findLastIndex((run) => run.cause === cause);
  const [oldest] = [...ticket.causes].sort((a, b) => lastSeen(a.id) - lastSeen(b.id));
  return { cause: oldest?.id ?? '', round, again: true };
}

/**
 * In a shift, a ticket that has been through all its rounds is played on your own, and that's a
 * review like any other. One that hasn't comes with hints, as an extra. Its next round stays the same.
 */
function counts(run: Finished): boolean {
  return !run.shift || run.round === 'solo';
}

export function standing(ticket: TicketCard, runs: Finished[]): Standing {
  const mine = runs.filter((run) => run.ticket === ticket.id && counts(run));
  const next = nextRun(ticket, runs);
  const lastSolo = mine.findLast((run) => run.round === 'solo');
  return {
    ticket,
    next,
    status:
      mine.length === 0
        ? 'Not started'
        : !lastSolo
          ? 'Under way'
          : lastSolo.helped
            ? 'Done with help'
            : 'Done alone',
    due: dueAfter(mine, next.round),
  };
}

/** The day a ticket comes back, going through its finished runs in order. */
function dueAfter(runs: Finished[], round: Round): number | null {
  const last = runs.at(-1);
  if (!last) return null;
  const day = (run: Finished) => dayOf(new Date(run.at));
  if (round !== 'solo') return day(last) + wait.hints;

  const solos = runs.filter((run) => run.round === 'solo');
  if (solos.length === 0) return day(last) + wait.solo;

  let alone = 0; // how many reviews in a row were done alone
  let due = Number.NEGATIVE_INFINITY;
  for (const run of solos) {
    const done = day(run);
    if (run.helped || run.wrong >= 2) {
      alone = 0;
      due = done + wait.again;
    } else {
      // One done early starts the same wait again. Remembering it so soon doesn't earn a longer one.
      if (done >= due) alone++;
      due = done + (wait.reviews[Math.max(0, alone - 1)] ?? wait.reviews.at(-1) ?? 0);
    }
  }
  return due;
}

/** Why something is offered. */
export type Reason = 'unfinished' | 'due' | 'new' | 'early';

export interface Offer extends Standing {
  reason: Reason;
}

export interface Plan {
  first: Offer | null;
  early: Standing | null; // when nothing is due and something new is offered, what could be done early
  waiting: Offer[]; // what else is unfinished or due, longest first
}

/** What Today recommends, and what else is waiting. The rules are in docs/product.md. */
export function plan(
  tickets: TicketCard[],
  saved: { current: Record<string, Run>; runs: Finished[] },
  today: number,
): Plan {
  const all = tickets.map((ticket) => standing(ticket, saved.runs));
  const unfinished = all.filter(({ ticket }) => saved.current[ticket.id]);
  const rest = all.filter((each) => !unfinished.includes(each));
  // When two are equal, change sides: from servers to the classroom, or back.
  const room = (id: string | undefined) =>
    tickets.find((each) => each.id === id)?.group === 'classroom';
  const lastRoom = room(saved.runs.at(-1)?.ticket);
  const turn = (each: Standing) =>
    saved.runs.length > 0 && room(each.ticket.id) === lastRoom ? 1 : 0;

  const byDay = (a: Standing, b: Standing) =>
    (a.due ?? 0) - (b.due ?? 0) || turn(a) - turn(b) || a.ticket.number - b.ticket.number;
  const back = rest.filter(({ due }) => due !== null).sort(byDay);
  const due = back.filter((each) => (each.due ?? 0) <= today);
  const [fresh] = rest
    .filter((each) => each.due === null)
    .sort((a, b) => turn(a) - turn(b) || a.ticket.number - b.ticket.number);
  const begun = back.filter(({ next }) => !next.again).length;

  const offer = (each: Standing | undefined, reason: Reason): Offer | null =>
    each ? { ...each, reason } : null;
  const [oldest] = due;
  const first =
    offer(unfinished[0], 'unfinished') ??
    (oldest && today - (oldest.due ?? 0) >= overdue ? offer(oldest, 'due') : null) ??
    (begun < mostBegun ? offer(fresh, 'new') : null) ??
    offer(oldest, 'due') ??
    offer(fresh ?? back[0], 'early');

  const waiting: Offer[] = [
    ...unfinished.map((each) => ({ ...each, reason: 'unfinished' as const })),
    ...due.map((each) => ({ ...each, reason: 'due' as const })),
  ].filter((each) => each.ticket !== first?.ticket);
  const soonest = back.find((each) => each.ticket !== first?.ticket) ?? null;
  return { first, waiting, early: first?.reason === 'early' ? soonest : null };
}

const dates = {
  weekday: new Intl.DateTimeFormat('en-CA', { weekday: 'long', timeZone: 'UTC' }),
  date: new Intl.DateTimeFormat('en-CA', { month: 'long', day: 'numeric', timeZone: 'UTC' }),
};

/** A day as someone would say it: 'today', 'tomorrow', 'Thursday', 'January 14'. */
export function sayDay(day: number, today: number): string {
  const away = day - today;
  if (away === 0) return 'today';
  if (away === 1) return 'tomorrow';
  if (away === -1) return 'yesterday';
  const date = new Date(day * 86_400_000);
  return (Math.abs(away) < 7 ? dates.weekday : dates.date).format(date);
}
