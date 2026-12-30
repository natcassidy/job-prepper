import { act, begin, type Do, faultBy, type Lab } from '../net/lab';

/**
 * What's kept in the browser: which faults they've had, in order, so the next one is new.
 *
 * The first version of this app kept its progress under `job-prepper`. Nothing here reads that or
 * touches it, so it's still there.
 */
const key = 'job-prepper-lab';

interface Saved {
  version: 1;
  been: string[]; // ids from faults.ts, oldest first
  fault?: string; // the one that was open
}

const empty: Saved = { version: 1, been: [] };

export function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Saved> | null;
    if (saved?.version !== 1 || !Array.isArray(saved.been)) return empty;
    const been = saved.been.filter((id) => typeof id === 'string');
    return { version: 1, been, ...(typeof saved.fault === 'string' && { fault: saved.fault }) };
  } catch {
    return empty;
  }
}

export function save(been: string[], lab: Lab) {
  const saved: Saved = {
    version: 1,
    been: been.slice(-200),
    ...(lab.fault && !lab.fixed && { fault: lab.fault.id }),
  };
  try {
    localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    // A full or blocked store costs them the order of the faults, and nothing else.
  }
}

/** The network as it was left: the same fault again, without what they'd changed. */
export function start(): Lab {
  const { fault } = load();
  return begin(fault ? faultBy(fault) : undefined);
}

export type Reduce = (lab: Lab, action: Do | { do: 'begin'; lab: Lab }) => Lab;
export const reduce: Reduce = (lab, action) =>
  action.do === 'begin' ? action.lab : act(lab, action);
