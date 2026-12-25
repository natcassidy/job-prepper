import type { Fact, Observation, Pattern, Ticket } from './contract';

/** True when every field the pattern gives is the same in the observation. */
export function matches(pattern: Pattern, seen: Observation): boolean {
  return Object.entries(pattern).every(([field, value]) => seen[field] === value);
}

/**
 * The facts some output proves: the ones seen directly, then any that can now be worked out by
 * adding them to what's already known. A repeated check proves the same things again.
 */
export function teach(ticket: Ticket, observed: Observation[], known: string[]): string[] {
  const proved = ticket.facts
    .filter((fact) => fact.when?.some((pattern) => observed.some((seen) => matches(pattern, seen))))
    .map((fact) => fact.id);
  return [...proved, ...workOut(ticket, proved, known)];
}

/** Facts that follow from new ones, with the help of old ones. */
export function workOut(ticket: Ticket, fresh: string[], known: string[]): string[] {
  const found: string[] = [];
  const has = (id: string) => known.includes(id) || fresh.includes(id) || found.includes(id);
  const isNew = (id: string) => fresh.includes(id) || found.includes(id);
  for (let before = -1; before !== found.length; ) {
    before = found.length;
    for (const { id, from } of ticket.facts) {
      if (from && !isNew(id) && from.every(has) && from.some(isNew)) found.push(id);
    }
  }
  return found;
}

/** Everything a set of notes amounts to: with a combined note go its parts, and the other way round. */
export function amounts(ticket: Ticket, notes: string[]): string[] {
  const all = [...notes];
  for (const id of all) all.push(...(fact(ticket, id).from ?? []).filter((f) => !all.includes(f)));
  return [...all, ...workOut(ticket, all, [])];
}

export function fact(ticket: Ticket, id: string): Fact {
  const found = ticket.facts.find((each) => each.id === id);
  if (!found) throw new Error(`${ticket.id} has no fact called ${id}`);
  return found;
}
