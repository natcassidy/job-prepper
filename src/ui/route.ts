import { useSyncExternalStore } from 'react';
import { isCall } from '../network/calls';
import { cardOf } from '../tickets';

export type Route =
  | { page: 'today' }
  | { page: 'notebook' }
  | { page: 'shift'; id?: string } // with an id, one of its calls
  | { page: 'network'; id?: string } // the same
  | { page: 'ticket' | 'lab'; id: string }
  | { page: 'unknown' };

/** Reads the part of the address after `#`. Nothing at all means Today. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/$/, '');
  switch (path) {
    case '':
    case 'today':
      return { page: 'today' };
    case 'notebook':
    case 'network':
    case 'shift':
      return { page: path };
    default: {
      const [, call = ''] = /^network\/([a-z\d-]+)$/.exec(path) ?? [];
      if (isCall(call)) return { page: 'network', id: call };
      const [, page, id = ''] = /^(ticket|lab|shift)\/([a-z-]+)$/.exec(path) ?? [];
      const card = cardOf(id);
      if (card && (page === 'ticket' || page === 'shift')) return { page, id };
      return card?.lab ? { page: 'lab', id } : { page: 'unknown' };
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
