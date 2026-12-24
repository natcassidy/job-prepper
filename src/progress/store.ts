import type { Round } from '../engine/contract';
import { helped, type Run, type WriteUp } from '../engine/run';

/**
 * Everything the app keeps, under one key in the learner's browser.
 *
 * An update must never lose progress. So a change of shape bumps `version`, adds a step to
 * `migrations`, and adds a saved sample of the old shape to the tests.
 */
export interface Saved {
  version: 1;
  current: Record<string, Run>; // unfinished runs, by ticket
  runs: Finished[]; // oldest first
  writeUps: SavedWriteUp[];
  settings: { shortcuts?: false }; // single-key shortcuts can be turned off
}

/** A finished run is kept as its result. Only an unfinished one keeps its log. */
export interface Finished {
  ticket: string;
  cause: string;
  round: Round;
  at: string; // when it was finished, as an ISO date
  helped: boolean; // used a hint
  wrong: number; // causes named that didn't fit
}

export interface SavedWriteUp extends Omit<WriteUp, 'cause'> {
  ticket: string;
  round: Round;
  at: string;
  what: string; // what was wrong, in the learner's words
}

export type Trouble = 'unreadable' | 'not-saved' | null;

const key = 'job-prepper';
const empty: Saved = { version: 1, current: {}, runs: [], writeUps: [], settings: {} };

/** From each version to the next. */
const migrations: Record<number, (old: unknown) => unknown> = {};

/** Reads saved data of any version this app has had. Throws if it can't. */
export function read(text: string): Saved {
  let data = JSON.parse(text) as { version?: unknown };
  if (typeof data !== 'object' || data === null || typeof data.version !== 'number') {
    throw new Error('not saved by this app');
  }
  while (data.version !== empty.version) {
    const migrate = migrations[data.version as number];
    if (!migrate) throw new Error(`no way to read version ${data.version}`);
    data = migrate(data) as { version: number };
  }
  const saved = { ...empty, ...data } as Saved;
  if (
    !Array.isArray(saved.runs) ||
    !Array.isArray(saved.writeUps) ||
    typeof saved.current !== 'object'
  ) {
    throw new Error('parts are missing');
  }
  return saved;
}

export type Store = ReturnType<typeof createStore>;

/** `storage` is a function because even asking for localStorage can throw. */
export function createStore(storage: () => Storage) {
  let saved = empty;
  let trouble = null as Trouble;
  const listeners = new Set<() => void>();
  let snapshot = { saved, trouble };

  const announce = () => {
    snapshot = { saved, trouble };
    for (const listener of listeners) listener();
  };

  function load() {
    let text: string | null = null;
    try {
      text = storage().getItem(key);
    } catch {
      trouble = 'not-saved';
    }
    if (text === null) saved = empty;
    else {
      try {
        saved = read(text);
      } catch {
        // Keep the original before anything can overwrite it.
        saved = empty;
        trouble = 'unreadable';
        try {
          storage().setItem(`${key}-unreadable`, text);
        } catch {
          trouble = 'not-saved';
        }
      }
    }
    announce();
  }

  load();
  return {
    get: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Another tab changed something. */
    reload(changed: string | null) {
      if (changed === key || changed === null) load();
    },
    update(change: (saved: Saved) => Saved) {
      saved = change(saved);
      try {
        storage().setItem(key, JSON.stringify(saved));
        if (trouble === 'not-saved') trouble = null;
      } catch {
        trouble = 'not-saved';
      }
      announce();
    },
    /** The text that couldn't be read, so the learner can keep it. */
    unreadable(): string | null {
      try {
        return storage().getItem(`${key}-unreadable`);
      } catch {
        return null;
      }
    },
  };
}

export function keep(run: Run) {
  return (saved: Saved): Saved => ({ ...saved, current: { ...saved.current, [run.ticket]: run } });
}

export function discard(ticket: string) {
  return (saved: Saved): Saved => {
    const { [ticket]: _, ...current } = saved.current;
    return { ...saved, current };
  };
}

/** Turns an unfinished run into its result and its write-up. */
export function finish(run: Run, at: string) {
  return (saved: Saved): Saved => {
    const { ticket, cause, round, log, writeUp } = run;
    const { cause: what, ...rest } = writeUp;
    const result: Finished = {
      ticket,
      cause,
      round,
      at,
      helped: helped(run),
      wrong: log.filter((entry) => entry.reply.is === 'wrong').length,
    };
    return {
      ...discard(ticket)(saved),
      runs: [...saved.runs, result],
      writeUps: [...saved.writeUps, { ticket, round, at, what, ...rest }],
    };
  };
}
