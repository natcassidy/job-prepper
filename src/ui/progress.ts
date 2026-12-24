import { useSyncExternalStore } from 'react';
import { createStore } from '../progress/store';

export const store = createStore(() => window.localStorage);
window.addEventListener('storage', (event) => store.reload(event.key));

export function useProgress() {
  return useSyncExternalStore(store.subscribe, store.get);
}
