import type { Ticket, TicketCard } from '../../engine/contract';
import { type Call, type State, stateOf } from '../../engine/shift';
import { words as clockWords } from '../ticket/ClassClock';
import { long } from '../ticket/minutes';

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

/** How long ago somebody said something. */
export function ago(minutes: number): string {
  const said = long(minutes);
  return minutes < 1 ? 'Just now' : `${said[0]?.toUpperCase()}${said.slice(1)} ago`;
}

/** What to finish before a shift can open. */
export function sayOpener(tickets: TicketCard[]): string {
  const names = tickets.map(({ title }) => `“${title}”`);
  const which = new Intl.ListFormat('en-GB').format(names);
  return names.length === 1
    ? `It opens after a round of one more ticket. ${which} would do.`
    : `It opens after a round of ${names.length === 2 ? 'two' : 'three'} more tickets. ${which} would do.`;
}
