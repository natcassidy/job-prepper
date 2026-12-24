import { createContext, useContext } from 'react';
import type { Cause, Ticket } from '../../engine/contract';
import type { Next } from '../../engine/moves';
import type { Event, Run } from '../../engine/run';

/** Where focus goes next. Whatever should take it carries the same name in `data-focus`. */
export type Focus = 'panel' | 'answer' | 'output' | 'reply' | 'console' | 'help';

export interface Playing {
  ticket: Ticket;
  cause: Cause;
  run: Run;
  send: (event: Event, focus?: Focus) => void;
  /** The next move, in the Guided round or after “Show me”. Otherwise the learner decides. */
  next: Next | null;
  /** On your own: commands are typed, and there are no check buttons. */
  typing: boolean;
  /** The computer the console is on, by its key in the world. */
  on: string;
  moveTo: (on: string) => void;
  /** The line being typed, kept here because turning a tablet rebuilds the console. */
  line: string;
  setLine: (line: string) => void;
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
