import { createContext, useContext } from 'react';
import type { Cause, Ticket } from '../../engine/contract';
import type { Next } from '../../engine/moves';
import type { Event, Run } from '../../engine/run';
import type { Part } from '../../world/classroom';

/** Where focus goes next. Whatever should take it carries the same name in `data-focus`. */
export type Focus = 'panel' | 'answer' | 'output' | 'reply' | 'console' | 'help' | 'reading';

export interface Playing {
  ticket: Ticket;
  /** One of three calls at once. */
  inShift: boolean;
  cause: Cause;
  run: Run;
  send: (event: Event, focus?: Focus) => void;
  /** The next move, after “Show me”. Otherwise the learner decides. */
  next: Next | null;
  /** In the Guided round and after “Show me”, every result says what it means, once it's been read. */
  explains: boolean;
  /** The work is done by hand, in consoles or in the room itself. Only “Show me” brings buttons. */
  typing: boolean;
  /** There's a second column: what's found out, and what could be done, next to where it's done. */
  wide: boolean;
  /** The computer the console is on, by its key in the world. */
  on: string;
  moveTo: (on: string) => void;
  /** The line being typed, kept here because turning a tablet rebuilds the console. */
  line: string;
  setLine: (line: string) => void;
  /** Classroom tickets: the part of the room in hand, on the step that's open. */
  part: Part | undefined;
  setPart: (part: Part | null) => void;
  /** The log entry the learner chose to look back at, from their notes. */
  view: number | null;
  look: (entry: number) => void;
  /** The log entry whose result is there to be read: the last one, or the one looked back at. */
  reading: number;
  toReading: () => void;
  /** Another step was opened, and nothing has been done on it yet. */
  movedOn: boolean;
  /** The cause and notes picked so far, kept while the learner goes back to check something. */
  picked: { cause: string; proof: string[] };
  pick: (picked: Playing['picked']) => void;
}

export const PlayingContext = createContext<Playing | null>(null);

export function usePlaying(): Playing {
  const playing = useContext(PlayingContext);
  if (!playing) throw new Error('used outside a ticket');
  return playing;
}
