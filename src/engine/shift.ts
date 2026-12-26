import type { Stuck, Ticket } from './contract';
import { type Entry, type Event, play, proven, type Run, spent, start, time, worked } from './run';

/**
 * A mixed shift: three calls at once, worked in any order. Each call is an ordinary run. What's added
 * is one clock for all of them, so that time spent on one call is time the others wait.
 */
export interface Shift {
  at: string; // when it began, as an ISO date. It names the shift
  calls: Call[]; // in the order they came in
  spans: Span[]; // what the learner was on, and when, oldest first
  words: string; // what they'd do differently, saved as it's typed
  compared?: true; // our view has been shown beside theirs
}

export interface Call {
  ticket: string;
  cause: string;
  run: Run | null; // null once it's been written up
  touched?: number; // the minute the learner last did anything about it
  began?: number; // the minute of the first check. Asking isn't beginning
  going?: number; // the minute people could work again
  left?: number; // what was left on the class clock then. Below zero, the class was late
}

/** Story minutes, counted from the start of the shift. */
export interface Span {
  ticket: string;
  from: number;
  to: number;
}

/** One ticket for a shift, with the cause it will have. */
export interface Chosen {
  ticket: Ticket;
  cause: string;
  round: Run['round'];
}

export function begin(chosen: Chosen[], at: string): Shift {
  return {
    at,
    calls: chosen.map(({ ticket, cause, round }) => ({
      ticket: ticket.id,
      cause,
      run: start(ticket, cause, round, true),
    })),
    spans: [],
    words: '',
  };
}

/** How many story minutes in it is. */
export function minute({ spans }: { spans: Span[] }): number {
  return spans.at(-1)?.to ?? 0;
}

export function callOf(shift: Shift, ticket: string): Call | undefined {
  return shift.calls.find((call) => call.ticket === ticket);
}

/**
 * Story minutes one thing takes. A classroom has its own. On a server a look takes a minute and a
 * change takes two. Asking, reading, thinking and typing something wrong are free.
 */
export function took(ticket: Ticket, entry: Entry): number {
  if (ticket.clock) return spent(entry);
  if (!entry.shown.some(worked)) return 0;
  return entry.reply.is === 'fixed' ? 2 : 1;
}

/** The next shift, after something is done about one of its calls. */
export function work(ticket: Ticket, shift: Shift, event: Event): Shift {
  const call = callOf(shift, ticket.id);
  if (!call?.run) return shift;
  const run = play(ticket, call.run, event);
  if (run === call.run) return shift;

  const entry = run.log.length > call.run.log.length ? run.log.at(-1) : undefined;
  const minutes = entry ? took(ticket, entry) : 0;
  const before = minute(shift);
  const now = before + minutes;
  const checked = !!entry && entry.shown.some(worked);
  const works = ticket.clock ? run.began !== undefined : proven(ticket, run);
  const clock = works && time(ticket, run);

  return {
    ...shift,
    spans: minutes ? onto(shift.spans, { ticket: ticket.id, from: before, to: now }) : shift.spans,
    calls: shift.calls.map((each) => {
      if (each === call) {
        return {
          ...call,
          run,
          ...(entry && { touched: now }),
          ...(checked && call.began === undefined && { began: before }),
          ...(works &&
            call.going === undefined && { going: now, ...(clock && { left: clock.left }) }),
        };
      }
      // Everyone else has waited that long. A class that has started isn't waiting any more.
      return minutes && each.run && each.run.began === undefined
        ? { ...each, run: { ...each.run, elsewhere: (each.run.elsewhere ?? 0) + minutes } }
        : each;
    }),
  };
}

/** Carrying on with the same call makes its last stretch longer. */
function onto(spans: Span[], next: Span): Span[] {
  const last = spans.at(-1);
  return last?.ticket === next.ticket
    ? [...spans.slice(0, -1), { ...last, to: next.to }]
    : [...spans, next];
}

/** How far a call has got, for the queue. */
export type State =
  | { is: 'waiting' } // nobody has been back to them
  | { is: 'heard'; left?: number } // asked something, and checked nothing. `left` is a class clock
  | { is: 'begun'; left?: number }
  | { is: 'going' } // people can work, and the cause is still there
  | { is: 'closed' } // and not written up yet
  | { is: 'done' };

export function stateOf(ticket: Ticket, { run, began, going }: Call): State {
  if (!run) return { is: 'done' };
  if (run.closed) return { is: 'closed' };
  if (going !== undefined) return { is: 'going' };
  if (run.log.length === 0) return { is: 'waiting' };
  const clock = time(ticket, run);
  return { is: began === undefined ? 'heard' : 'begun', ...(clock && { left: clock.left }) };
}

/** Minutes without a word, after which a caller tries again. */
const patience = 8;

/** True when a caller has heard nothing for a while and still can't work. */
export function chasing(shift: Shift, call: Call): boolean {
  return call.going === undefined && minute(shift) - (call.touched ?? 0) >= patience;
}

export function over(shift: Shift): boolean {
  return shift.calls.every((call) => call.run === null);
}

/**
 * How hard a call pulls. It weighs how many people are stuck against how soon it matters. Only the
 * review uses it, only to compare two calls, and the learner never sees a number.
 */
export function pull({ many, by }: Stuck): number {
  const when = by <= 15 ? 0 : by <= 180 ? 1 : 2;
  return { everyone: [9, 7, 4], some: [8, 5, 2], one: [3, 2, 1] }[many][when] ?? 0;
}

/** Less than this between two calls, and either one can go first. */
const clear = 3;

/** This many minutes on one call before turning to a more pressing one is worth a word. */
const noticeable = 3;

export interface Weighed {
  call: Call;
  stuck: Stuck;
  place: number; // when they turned to it: 1, 2 or 3
}

export interface Judged {
  order: Weighed[]; // as the learner took them
  ours: Weighed[]; // the most pressing first
  waited: { sooner: Weighed; than: Weighed; minutes: number }[]; // what we'd have turned round
  either: [Weighed, Weighed][]; // neighbours in ours that could go either way
}

/** The order the learner chose, held against how many people were stuck and how soon it mattered. */
export function judge(shift: Shift, stuckIn: (call: Call) => Stuck): Judged {
  const order = [...shift.calls]
    .sort((a, b) => (a.began ?? Infinity) - (b.began ?? Infinity))
    .map((call, i): Weighed => ({ call, stuck: stuckIn(call), place: i + 1 }));
  const ours = [...order].sort(
    (a, b) => pull(b.stuck) - pull(a.stuck) || a.stuck.by - b.stuck.by || a.place - b.place,
  );

  const waited = order.flatMap((than) =>
    order.flatMap((sooner) => {
      if (sooner.place <= than.place || pull(sooner.stuck) - pull(than.stuck) < clear) return [];
      const until = sooner.call.began ?? minute(shift);
      const minutes = shift.spans
        .filter(({ ticket }) => ticket === than.call.ticket)
        .reduce((sum, { from, to }) => sum + Math.max(0, Math.min(to, until) - from), 0);
      return minutes >= noticeable ? [{ sooner, than, minutes }] : [];
    }),
  );
  const either = ours.flatMap((each, i): [Weighed, Weighed][] => {
    const next = ours[i + 1];
    return next && pull(each.stuck) - pull(next.stuck) < clear ? [[each, next]] : [];
  });
  return { order, ours, waited, either };
}
