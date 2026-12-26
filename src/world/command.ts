import type { Machine, Observation, World } from '../engine/contract';
import type { Param } from './powershell/bind';
import type { Column, Item } from './powershell/format';

/** One command the consoles understand. Each file in `commands/` exports a list of these. */
export interface Command {
  name: string;
  aliases?: string[];
  summary: string; // for `help`
  example: string; // for `help`
  source: string; // where its syntax and output are documented
  on?: (machine: Machine, world: World) => boolean; // which machines have it. Default: all of them
  params?: Param[]; // leave out for old programs such as ping, which read their words themselves
  paths?: string[] | ((world: World, on: string) => string[]); // places it reads, which Tab completes one folder at a time
  errorId?: string; // the last part of PowerShell's error id
  run: (call: Call) => Output;
}

/** What a command is given to work with. The world is read only: change it through `change`. */
export interface Call {
  world: World;
  on: string; // the machine's key in the world
  machine: Machine;
  line: string; // as typed, tidied
  words: string[]; // for programs without parameters
  get: (param: string) => string | undefined;
  all: (param: string) => string[];
  has: (param: string) => boolean;
}

export interface Output {
  text?: string; // plain text output
  // or objects, which a pipe can reshape. `list` is what Format-List shows when it isn't told.
  objects?: {
    items: Item[];
    layout?: (string | Column)[];
    list?: string[];
    before?: string;
    groupBy?: string;
  };
  observed?: Seen[];
  change?: (draft: World) => void; // set when the command would change something
  note?: string; // one line from us, never from the machine
}

/**
 * An observation, and what has to be on screen for the learner to have seen it: the columns, and
 * the `text` in them that says so, when it could be cut off.
 */
export type Seen = Observation | { saw: Observation; in: string[]; text?: string };
