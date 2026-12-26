import { describe, expect, it } from 'vitest';
import { walkCause, walkShape } from '../engine/walk';
import { tickets } from './shared/all';

// `npm run walk` prints these lines. They name the ticket and the round, and never the cause.
describe.each(tickets)('$id', (ticket) => {
  it('holds together', () => {
    expect(walkShape(ticket)).toEqual([]);
  });

  it.each(ticket.causes)('$round', (cause) => {
    expect(walkCause(ticket, cause)).toEqual([]);
  });
});
