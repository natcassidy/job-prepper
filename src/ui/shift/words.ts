import type { Ticket } from '../../engine/contract';
import { type Call, type State, stateOf } from '../../engine/shift';
import { words as clockWords } from '../ticket/ClassClock';

/** Where a call stands, in a sentence. */
export function sayState(ticket: Ticket, call: Call): string {
  const state = stateOf(ticket, call);
  const { name } = ticket.caller;
  switch (state.is) {
    case 'waiting':
      return `You haven’t talked to ${name} yet.`;
    case 'heard':
      return `You’ve talked, and haven’t started.${clock(state)}`;
    case 'begun':
      return `You’ve started on this one.${clock(state)}`;
    case 'going':
      return ticket.clock && !call.run?.named
        ? 'The class can start. You haven’t found the cause yet.'
        : 'It works again. It isn’t closed yet.';
    case 'closed':
      return 'Closed. It still needs writing up.';
    case 'done':
      return 'Closed and written up.';
  }
}

function clock({ left }: Extract<State, { left?: number }>): string {
  return left === undefined ? '' : ` ${clockWords(left, false)}`;
}

/** What to press to go there. */
export function sayGo(ticket: Ticket, call: Call): string {
  const { is } = stateOf(ticket, call);
  const { name } = ticket.caller;
  if (is === 'waiting') return `Talk to ${name}`;
  return is === 'closed' ? `Write up ${name}’s call` : `Go back to ${name}`;
}
