import type { Ticket, TicketCard } from '../engine/contract';
import list from './shared/cards.json';

/** Every ticket, as Today lists it. `npm run cards` writes these from the tickets themselves. */
export const cards = list as TicketCard[];

export function cardOf(id: string): TicketCard | undefined {
  return cards.find((card) => card.id === id);
}

// Each ticket is one file here, so adding one never means editing a shared list. A whole ticket is
// about 10 kB to send, so none of them holds up the first page.
const files = import.meta.glob<Ticket>(['./*.ts', '!./index.ts', '!./*.test.ts'], {
  import: 'ticket',
});

const here = new Map<string, Ticket>();
const coming = new Map<string, Promise<Ticket>>();

/** Says that a ticket couldn't be fetched, which is the connection's doing and not the app's. */
export class NotLoaded extends Error {}

/** A ticket that's already been fetched. */
export const loaded = (id: string) => here.get(id);

/** Fetches a ticket, once. */
export function load(id: string): Promise<Ticket> {
  const already = coming.get(id);
  if (already) return already;
  const fetching = (files[`./${id}.ts`]?.() ?? Promise.reject(new Error('no such file'))).then(
    (ticket) => {
      here.set(id, ticket);
      return ticket;
    },
    (error: unknown) => {
      throw new NotLoaded(`${id}: ${error instanceof Error ? error.message : error}`);
    },
  );
  coming.set(id, fetching);
  return fetching;
}

/** Lets a ticket that couldn't be fetched be tried again. */
export function forgetFailed() {
  for (const id of coming.keys()) if (!here.has(id)) coming.delete(id);
}
