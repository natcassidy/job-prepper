import { perform } from '../world/perform';
import type { Action, Cause, Ticket, World } from './contract';
import { fact, teach } from './learn';
import { broken, causeOf, type Event, known, play, type Run } from './run';

/**
 * Reading what came back. The learner says what an output tells them, and only then does it go in
 * their notes. What they choose from is what the output does show, beside what the same action would
 * have shown with something else wrong.
 */
export interface Reading {
  id: string; // a fact, or a wrong reading of one
  says: string;
  right: boolean;
}

/** What one log entry could be telling the learner. Empty when it has nothing new, or no choice in it. */
export function readings(ticket: Ticket, run: Run, entry: number): Reading[] {
  const { event, reply, shown = [] } = run.log[entry] ?? {};
  if (!run.reads || run.showing || run.named || event?.do !== 'act' || reply?.is !== 'shown')
    return [];
  return options(
    ticket,
    causeOf(ticket, run.cause),
    event.action,
    shown.flatMap(({ facts }) => facts).filter((id) => !known(run).includes(id)),
  );
}

/** The same for an action that hasn't been done yet, by the facts in it that would be new. */
export function options(ticket: Ticket, cause: Cause, action: Action, fresh: string[]): Reading[] {
  const seen = fresh.map((id) => fact(ticket, id)).filter(({ when }) => when);
  if (seen.length === 0) return [];
  const wrong = [
    ...elsewhere(ticket, cause, action).map((id) => ({ id, says: fact(ticket, id).note })),
    ...seen.flatMap(({ id, unlike = [] }) => unlike.map((says, i) => ({ id: `${id}~${i}`, says }))),
  ];
  if (wrong.length === 0) return [];
  return [
    ...seen.map(({ id, note }) => ({ id, says: note, right: true })),
    ...wrong.map((each) => ({ ...each, right: false })),
  ].sort((a, b) => a.says.localeCompare(b.says));
}

/** What the same action teaches with something else wrong, or nothing, and that isn't true this time. */
function elsewhere(ticket: Ticket, cause: Cause, action: Action): string[] {
  const others = ticket.causes.filter(({ id }) => id !== cause.id);
  // A change list tells a story, and another fault's story would give away that fault's round.
  const story = action.do === 'look' && !!ticket.healthy.documents?.[action.at];
  const worlds = [ticket.healthy, ...(story ? [] : others.map((each) => broken(ticket, each)))];
  const here = teach(ticket, observe(broken(ticket, cause), action), []);
  const holds = new Set([...findable(ticket, cause), ...here]);
  const seen = worlds.flatMap((world) => teach(ticket, observe(world, action), []));
  return [...new Set(seen)].filter((id) => fact(ticket, id).when && !holds.has(id));
}

const found = new WeakMap<Ticket, Map<string, Set<string>>>();

/** Everything the learner could find out before anything is fixed. A ticket never changes, so once is enough. */
export function findable(ticket: Ticket, cause: Cause): Set<string> {
  const causes = found.get(ticket) ?? new Map<string, Set<string>>();
  found.set(ticket, causes);
  const before = causes.get(cause.id);
  if (before) return before;
  const world = broken(ticket, cause);
  const told = Object.values(cause.answers).flatMap((answer) => answer.facts ?? []);
  const checks = ticket.steps.flatMap((step) => step.checks);
  const seen = checks.flatMap((check) => observe(world, check.action));
  const all = new Set([...told, ...teach(ticket, seen, told)]);
  causes.set(cause.id, all);
  return all;
}

function observe(world: World, action: Action) {
  try {
    return perform(world, action).observed;
  } catch {
    return []; // a computer or a window that only this fault's world has
  }
}

/** The right reading of the last result, for anything that plays a ticket by itself. */
export function rightly(ticket: Ticket, run: Run): Event | null {
  const entry = run.log.length - 1;
  const picked = readings(ticket, run, entry).filter(({ right }) => right);
  return picked.length > 0 ? { do: 'read', entry, picked: picked.map(({ id }) => id) } : null;
}

/** One event, by someone who reads every result right at once. */
export function attend(ticket: Ticket, run: Run, event: Event): Run {
  const after = play(ticket, run, event);
  const reading = after.log.length > run.log.length && rightly(ticket, after);
  return reading ? play(ticket, after, reading) : after;
}
