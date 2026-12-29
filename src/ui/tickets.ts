import { use } from 'react';
import type { Ticket } from '../engine/contract';
import { cards, forgetFailed, load } from '../tickets';
import { fetchNetwork } from './network/load';

/**
 * A whole ticket. The screen waits the first time, and never again.
 *
 * `use` has to be called every time, even for a ticket that's here already. React draws a screen
 * again once what it waited for arrives, and it breaks when a hook from the first time is missing.
 */
export function useTicket(id: string): Ticket {
  return use(load(id));
}

let every: Promise<Ticket[]> | undefined;

/** All of them. The Notebook reads through every ticket that's been played. */
export function useTickets(): Ticket[] {
  return use(all());
}

/** The same promise each time, because React knows one that it has seen before. */
function all(): Promise<Ticket[]> {
  every ??= marked(Promise.all(cards.map(({ id }) => marked(load(id)))));
  return every;
}

/** React looks for these two on a promise. Without them, one that's done still holds it up a moment. */
function marked<T>(promise: Promise<T>): Promise<T> {
  promise.then(
    (value) => Object.assign(promise, { status: 'fulfilled', value }),
    () => {}, // whoever asked for it hears about that
  );
  return promise;
}

/** After a failure has been shown, so that coming back tries again. */
export function tryAgain() {
  every = undefined;
  forgetFailed();
}

/** Fetches the tickets once the first screen is up, so the app works without a connection. */
export function fetchTheRest() {
  all().catch(tryAgain);
  fetchNetwork().catch(() => {}); // whoever opens it hears about that
}
