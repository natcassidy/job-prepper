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

let notes: Promise<typeof import('../../network/notes')> | undefined;

/** What the Notebook keeps of it, which is only fetched once there's something to keep. */
export function fetchNotes() {
  notes ??= import('../../network/notes').catch((error: unknown) => {
    notes = undefined;
    throw new NotLoaded(`network: ${error instanceof Error ? error.message : error}`);
  });
  return notes;
}

export function useNetwork() {
  return use(fetchNetwork());
}
