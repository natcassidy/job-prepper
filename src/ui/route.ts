import { useSyncExternalStore } from 'react';
import type { Ticket } from '../engine/contract';
import { ticketById } from '../tickets';

export type Route =
  | { page: 'today' }
  | { page: 'notebook' }
  | { page: 'ticket'; ticket: Ticket }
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
      const [, id = ''] = /^ticket\/([a-z-]+)$/.exec(path) ?? [];
      const ticket = ticketById(id);
      return ticket ? { page: 'ticket', ticket } : { page: 'unknown' };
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
