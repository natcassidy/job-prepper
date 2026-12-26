import type { Action, World } from '../engine/contract';
import * as video from './room';
import * as sound from './sound';

/**
 * The classroom, whichever half of it a ticket is about: the picture or the sound. The screens ask
 * here, so they don't have to know which.
 */
export type Part = video.Part | sound.Part;

/** Which part of the room an action is about, if it's about the room at all. */
export function partOf(action: Action): Part | undefined {
  return video.partOf(action) ?? sound.partOf(action);
}

export function partName({ sound: hasSound }: World, part: Part): string {
  const names: Partial<Record<Part, string>> = hasSound ? sound.partNames : video.partNames;
  return names[part] ?? '';
}

/** What can be done with a part now. */
export function controlsNow(world: World): {
  part: Part;
  label: string;
  action: Exclude<Action, { do: 'run' }>;
}[] {
  if (world.sound) return sound.controlsNow(world.sound);
  return world.room ? video.controlsNow(world.room) : [];
}
