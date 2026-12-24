import { useSyncExternalStore } from 'react';

export type Route = { page: 'today' } | { page: 'notebook' } | { page: 'unknown' };

/** Reads the part of the address after `#`. Nothing at all means Today. */
export function parseRoute(hash: string): Route {
  switch (hash.replace(/^#/, '').replace(/\/$/, '')) {
    case '':
    case 'today':
      return { page: 'today' };
    case 'notebook':
      return { page: 'notebook' };
    default:
      return { page: 'unknown' };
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
