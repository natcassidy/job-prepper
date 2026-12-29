import { createContext, useContext } from 'react';
import type { Cause, Ticket } from '../../engine/contract';
import type { Next } from '../../engine/moves';
import type { Event, Run } from '../../engine/run';
import type { Part } from '../../world/classroom';

/** Where focus goes next. Whatever should take it carries the same name in `data-focus`. */
export type Focus = 'panel' | 'answer' | 'output' | 'reply' | 'console' | 'help';

export interface Playing {
  ticket: Ticket;
  /** One of three calls at once. */
  inShift: boolean;
  cause: Cause;
  run: Run;
  send: (event: Event, focus?: Focus) => void;
  /** The next move, after “Show me”. Otherwise the learner decides. */
  next: Next | null;
  /** In the Guided round and after “Show me”, every result says what it means. */
  explains: boolean;
  /** On your own: there are no check buttons, only consoles or the room itself. */
  typing: boolean;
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
