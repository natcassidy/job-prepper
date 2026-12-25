import { useSyncExternalStore } from 'react';
import { dayOf } from '../../progress/schedule';

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/** Today, by the learner's own clock. It moves on by itself in a tab that's left open overnight. */
export function useToday(): number {
  return useSyncExternalStore(subscribe, () => dayOf(new Date()));
}
