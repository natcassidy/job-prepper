import { useSyncExternalStore } from 'react';
import type { Lab, Ticket } from '../engine/contract';
import { ticketById } from '../tickets';

export type Route =
  | { page: 'today' }
  | { page: 'notebook' }
  | { page: 'ticket'; ticket: Ticket }
  | { page: 'lab'; ticket: Ticket; lab: Lab }
  | { page: 'unknown' };

/** Reads the part of the address after `#`. Nothing at all means Today. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/$/, '');
  switch (path) {
    case '':
    case 'today':
      return { page: 'today' };
    case 'notebook':
      return { page: 'notebook' };
    default: {
      const [, page, id = ''] = /^(ticket|lab)\/([a-z-]+)$/.exec(path) ?? [];
      const ticket = ticketById(id);
      if (ticket && page === 'ticket') return { page, ticket };
      return ticket?.lab ? { page: 'lab', ticket, lab: ticket.lab } : { page: 'unknown' };
    }
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** The current hash as a string, which stays equal between renders until the address changes. */
export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash);
}
