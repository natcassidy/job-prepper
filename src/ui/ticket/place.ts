import type { Ticket } from '../../engine/contract';
import { type Event, play, type Run } from '../../engine/run';
import { callOf, work } from '../../engine/shift';
import { discard, finish, finishCall, keep, keepShift } from '../../progress/store';
import { store } from '../progress';

/**
 * Where a run is kept: by itself, or as one of the calls in a shift. The Ticket screen is the same for
 * both. Each reads from the store every time, because one click can send two events.
 */
export interface Place {
  inShift: boolean;
  /** Does it, saves it, and gives back the run as it was and as it is. */
  act: (ticket: Ticket, run: Run, event: Event) => { before: Run; after: Run };
  put: (run: Run) => void;
  drop: (ticket: string) => void;
  /** Keeps the result, and goes on to what comes next. */
  finish: (run: Run) => void;
}

const go = (hash: string) => {
  window.location.hash = hash;
};
const now = () => new Date().toISOString();

export const alone: Place = {
  inShift: false,
  act(ticket, run, event) {
    // A new run is only saved once something has happened in it.
    const before = store.get().saved.current[ticket.id] ?? run;
    const after = play(ticket, before, event);
    if (after !== before) store.update(keep(after));
    return { before, after };
  },
  put: (run) => store.update(keep(run)),
  drop: (ticket) => store.update(discard(ticket)),
  finish(run) {
    store.update(finish(run, now()));
    go('#today');
  },
};

/** Changes one call's run, and leaves the rest of the shift as it is. */
function replace(ticket: string, run: Run | null) {
  const { shift } = store.get().saved;
  if (!shift) return;
  const calls = shift.calls.map((call) => (call.ticket === ticket ? { ...call, run } : call));
  store.update(keepShift({ ...shift, calls }));
}

export const inShift: Place = {
  inShift: true,
  act(ticket, run, event) {
    const { shift } = store.get().saved;
    const before = (shift && callOf(shift, ticket.id)?.run) ?? run;
    if (!shift) return { before, after: before };
    const next = work(ticket, shift, event);
    if (next !== shift) store.update(keepShift(next));
    return { before, after: callOf(next, ticket.id)?.run ?? before };
  },
  put: (run) => replace(run.ticket, run),
  drop: (ticket) => replace(ticket, null),
  finish(run) {
    store.update(finishCall(run, now()));
    go('#shift');
  },
};
