import { use } from 'react';
import type { Ticket } from '../engine/contract';
import { cards, forgetFailed, load, loaded } from '../tickets';

/** A whole ticket. The screen waits the first time, and never again. */
export function useTicket(id: string): Ticket {
  return loaded(id) ?? use(load(id));
}

let every: Promise<Ticket[]> | undefined;

/** All of them. The Notebook reads through every ticket that's been played. */
export function useTickets(): Ticket[] {
  const here = cards.flatMap(({ id }) => loaded(id) ?? []);
  if (here.length === cards.length) return here;
  every ??= Promise.all(cards.map(({ id }) => load(id)));
  return use(every);
}

/** After a failure has been shown, so that coming back tries again. */
export function tryAgain() {
  every = undefined;
  forgetFailed();
}

/** Fetches the tickets once the first screen is up, so the app works without a connection. */
export function fetchTheRest() {
  Promise.all(cards.map(({ id }) => load(id))).catch(tryAgain);
}
