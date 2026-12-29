import type { Round } from '../engine/contract';
import { commandsUsed, helped, type Run, type WriteUp } from '../engine/run';
import { over, type Shift } from '../engine/shift';

/**
 * Everything the app keeps, under one key in the learner's browser.
 *
 * An update must never lose progress. So a change of shape bumps `version`, adds a step to
 * `migrations`, and adds a saved sample of the old shape to the tests.
 */
export interface Saved {
  version: 2;
  current: Record<string, Run>; // unfinished runs, by ticket
  runs: Finished[]; // oldest first
  writeUps: SavedWriteUp[];
  settings: { shortcuts?: false }; // single-key shortcuts can be turned off
  shift?: Shift; // the one being worked. It keeps its own runs
  shifts?: PastShift[]; // oldest first
  network?: Record<string, Found>; // finished calls on the Network screen, by kind of fault
}

export interface Found {
  at: string;
  helped: boolean;
  commands?: string[];
  places?: string[]; // where it's been found, by title, so the next one can be somewhere new
}

/** A finished run is kept as its result. Only an unfinished one keeps its log. */
export interface Finished {
  ticket: string;
  cause: string;
  round: Round;
  at: string; // when it was finished, as an ISO date
  helped: boolean; // used a hint
  wrong: number; // causes named that didn't fit
  commands?: string[]; // what was typed or run, for the Notebook. Version 1 didn't keep it
  shift?: true; // done as part of a mixed shift
}

/** A shift that's over: who was seen to in what order, and what the learner made of it. */
export interface PastShift {
  at: string; // when it began
  order: { ticket: string; cause: string }[];
  words: string;
}

export interface SavedWriteUp extends Omit<WriteUp, 'cause'> {
  ticket: string;
  round: Round;
  at: string; // the same moment as its run, which also tells write-ups apart
  what: string; // what was wrong, in the learner's words
}

export type Trouble = 'unreadable' | 'not-saved' | null;

const key = 'job-prepper';
const damagedKey = `${key}-unreadable`;
const empty: Saved = { version: 2, current: {}, runs: [], writeUps: [], settings: {} };

/** From each version to the next. */
const migrations: Record<number, (old: object) => object> = {
  1: (old) => ({ ...old, version: 2 }),
};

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
  if (!isWhole(saved)) throw new Error('parts are missing');
  return saved;
}

/** Enough of a check that no screen can trip over what's inside, whoever wrote the file. */
function isWhole({ current, runs, writeUps, settings, shift, shifts, network }: Saved): boolean {
  const isObject = (value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  const texts = (each: object, ...fields: string[]) =>
    fields.every((field) => typeof (each as Record<string, unknown>)[field] === 'string');
  const placed = (each: Finished | SavedWriteUp) =>
    isObject(each) &&
    texts(each, 'ticket', 'round', 'at') &&
    !Number.isNaN(new Date(each.at).getTime());
  const playable = (run: unknown) =>
    isObject(run) &&
    texts(run as Run, 'ticket', 'cause', 'round', 'stage', 'step') &&
    [(run as Run).log, (run as Run).notes, (run as Run).fixes].every(Array.isArray) &&
    [(run as Run).world, (run as Run).marks, (run as Run).writeUp].every(isObject);
  return (
    Array.isArray(runs) &&
    runs.every((run) => placed(run) && texts(run, 'cause')) &&
    Array.isArray(writeUps) &&
    writeUps.every((each) => placed(each) && texts(each, 'what', 'fix', 'prevent')) &&
    isObject(settings) &&
    isObject(current) &&
    Object.values(current).every(playable) &&
    (network === undefined || (isObject(network) && Object.values(network).every(isObject))) &&
    (shift === undefined ||
      (isObject(shift) &&
        texts(shift, 'at', 'words') &&
        [shift.calls, shift.spans].every(Array.isArray) &&
        shift.calls.every((call) => call.run === null || playable(call.run)))) &&
    (shifts === undefined ||
      (Array.isArray(shifts) &&
        shifts.every(
          (each) => isObject(each) && texts(each, 'at', 'words') && Array.isArray(each.order),
        )))
  );
}

export type Store = ReturnType<typeof createStore>;

/** `storage` is a function because even asking for localStorage can throw. */
export function createStore(storage: () => Storage) {
  let saved = empty;
  let trouble = null as Trouble;
  let locked = false; // true when saving would overwrite the only copy of something
  const listeners = new Set<() => void>();
  let snapshot = { saved, trouble };

  const announce = () => {
    snapshot = { saved, trouble };
    for (const listener of listeners) listener();
  };

  function load() {
    let text: string | null = null;
    trouble = null;
    locked = false;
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
          setAside(text);
        } catch {
          trouble = 'not-saved';
          locked = true;
        }
      }
    }
    announce();
  }

  /** Records that couldn't be read, each under a key of its own, so one never replaces another. */
  function setAside(text: string) {
    const kept = damagedKeys();
    if (kept.some((each) => storage().getItem(each) === text)) return;
    let free = damagedKey;
    for (let n = 2; kept.includes(free); n++) free = `${damagedKey}-${n}`;
    storage().setItem(free, text);
  }

  function damagedKeys(): string[] {
    const found: string[] = [];
    for (let n = 1; ; n++) {
      const each = n === 1 ? damagedKey : `${damagedKey}-${n}`;
      if (storage().getItem(each) === null) return found;
      found.push(each);
    }
  }

  function write(next: Saved) {
    saved = next;
    if (!locked) {
      try {
        storage().setItem(key, JSON.stringify(saved));
        if (trouble === 'not-saved') trouble = null;
      } catch {
        trouble = 'not-saved';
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
      write(change(saved));
    },
    /** Everything there is, as text for a file. */
    copy: () => JSON.stringify(saved, null, 2),
    /** The records that couldn't be read, oldest first, so the learner can keep them. */
    damaged(): string[] {
      try {
        return damagedKeys().map((each) => storage().getItem(each) ?? '');
      } catch {
        return [];
      }
    },
    /** Forgets everything, damaged records too. The screen asks first. */
    clear() {
      try {
        for (const each of damagedKeys()) storage().removeItem(each);
        storage().removeItem(key);
        trouble = null;
        locked = false;
      } catch {
        trouble = 'not-saved';
      }
      saved = empty;
      announce();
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
  return (saved: Saved): Saved => discard(run.ticket)(record(run, at)(saved));
}

function record(run: Run, at: string, inShift = false) {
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
      commands: commandsUsed(run),
      ...(inShift && { shift: true }),
    };
    return {
      ...saved,
      runs: [...saved.runs, result],
      writeUps: [...saved.writeUps, { ticket, round, at, what, ...rest }],
    };
  };
}

/**
 * A call on the Network screen that's over, with what was typed in it. Once it was done alone, help
 * another time doesn't undo that.
 */
export function keepCall(
  id: string,
  at: string,
  helped: boolean,
  typed: string[] = [],
  place?: string,
) {
  return (saved: Saved): Saved => {
    const before = saved.network?.[id];
    const earlier = Array.isArray(before?.commands) ? before.commands : [];
    const commands = [...new Set([...earlier, ...typed])].slice(-40);
    const been = Array.isArray(before?.places) ? before.places : [];
    const places = [...new Set([...been, ...(place ? [place] : [])])];
    const kept = {
      ...(before && !before.helped && helped ? before : { at, helped }),
      ...(commands.length > 0 && { commands }),
      ...(places.length > 0 && { places }),
    };
    return { ...saved, network: { ...saved.network, [id]: kept } };
  };
}

/** Puts a shift where it's kept, or takes it away. */
export function keepShift(shift: Shift | undefined) {
  return ({ shift: _, ...saved }: Saved): Saved => ({ ...saved, ...(shift && { shift }) });
}

/** One of a shift's calls has been written up. Its run goes with the others, and the shift goes on. */
export function finishCall(run: Run, at: string) {
  return (saved: Saved): Saved => {
    const { shift } = saved;
    if (!shift) return saved;
    const calls = shift.calls.map((call) =>
      call.ticket === run.ticket ? { ...call, run: null } : call,
    );
    return { ...record(run, at, true)(saved), shift: { ...shift, calls } };
  };
}

/** Puts a finished shift with the others. */
export function finishShift(order: PastShift['order']) {
  return (saved: Saved): Saved => {
    const { shift, shifts = [] } = saved;
    if (!shift || !over(shift)) return saved;
    const past: PastShift = { at: shift.at, order, words: shift.words };
    return { ...keepShift(undefined)(saved), shifts: [...shifts, past] };
  };
}

/** Changes the words of a write-up that's already in the Notebook. */
export function rewrite(at: string, words: Pick<SavedWriteUp, 'what' | 'fix' | 'prevent'>) {
  return (saved: Saved): Saved => ({
    ...saved,
    writeUps: saved.writeUps.map((each) => (each.at === at ? { ...each, ...words } : each)),
  });
}
