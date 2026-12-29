import { use } from 'react';
import { NotLoaded } from '../../tickets';

let coming: Promise<typeof import('./Network')> | undefined;

/** The Network screen comes by itself, so the first page stays light. */
export function fetchNetwork() {
  coming ??= import('./Network').catch((error: unknown) => {
    coming = undefined; // so that coming back tries again
    throw new NotLoaded(`network: ${error instanceof Error ? error.message : error}`);
  });
  return coming;
}

export function useNetwork() {
  return use(fetchNetwork());
}
