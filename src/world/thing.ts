import type { Action, Observation, Show, World } from '../engine/contract';

/**
 * Something in the world that isn't a console: a browser, a document, a setting, a cable. Each
 * file in `things/` exports one. The first that recognises an action handles it.
 */
export interface Thing {
  look?: (world: World, at: string) => Look | undefined;
  set?: (world: World, action: Extract<Action, { do: 'set' }>) => Look | undefined;
}

export interface Look {
  show: Show;
  observed?: Observation[];
  change?: (draft: World) => void;
  minutes?: number; // story minutes it takes, where a class is waiting
  says?: { where: string; does: string }; // a change in words, for the fix cards
}
