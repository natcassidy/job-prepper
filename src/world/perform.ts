import type { Action, Observation, Show, World } from '../engine/contract';
import { type } from './console';
import type { Look, Thing } from './thing';

const files = import.meta.glob<{ thing: Thing }>(['./things/*.ts', '!**/*.test.ts'], {
  eager: true,
});
const things = Object.values(files).map((file) => file.thing);

export interface Result {
  world: World; // the same object for a check. A changed copy for anything that changes something
  changed: boolean;
  show: Show;
  observed: Observation[];
  known: boolean; // false when the console didn't recognise the command
  note?: string; // one line from us
}

/** The only way to read or change the world. Never alters the world it's given. */
export function perform(world: World, action: Action): Result {
  if (action.do === 'run') {
    const { text, observed, known, change, note } = type(world, action.on, action.command);
    return {
      ...changed(world, change),
      show: { as: 'terminal', text },
      observed,
      known,
      ...(note && { note }),
    };
  }
  const { show, observed = [], change } = find(world, action);
  return { ...changed(world, change), show, observed, known: true };
}

function find(world: World, action: Exclude<Action, { do: 'run' }>): Look {
  for (const thing of things) {
    const found =
      action.do === 'look' ? thing.look?.(world, action.at) : thing.set?.(world, action);
    if (found) return found;
  }
  throw new Error(`Nothing in the world understands ${JSON.stringify(action)}`);
}

function changed(world: World, change: ((draft: World) => void) | undefined) {
  if (!change) return { world, changed: false };
  const draft = structuredClone(world);
  change(draft);
  return { world: draft, changed: true };
}
