import { describe, expect, it } from 'vitest';
import { ticket } from '../tickets/blank-projector';
import { review } from './review';
import { checkOf, type Event, known, play, type Run, start, time } from './run';

// SPOILERS: this plays the classroom ticket.

const doing = (run: Run, ...events: Event[]) =>
  events.reduce((each, event) => play(ticket, each, event), run);
const check = (id: string): Event => ({ do: 'act', action: checkOf(ticket, id).action });
const fresh = start(ticket, 'panel-input', 'hints');
const left = (run: Run) => time(ticket, run)?.left;

describe('the class clock', () => {
  it('moves for things done in the room, and nothing else', () => {
    expect(left(fresh)).toBe(10);
    const talked = doing(
      fresh,
      { do: 'ask', question: 'earlier' },
      { do: 'go', stage: 'check' },
      { do: 'open', step: 'pass' },
      { do: 'mark', step: 'pass', as: 'working' },
      { do: 'hint' },
      check('screen'),
    );
    expect(left(talked)).toBe(10);
    expect(left(doing(talked, check('panel'), check('restart')))).toBe(5.5);
  });

  it('takes nothing for a change that was held', () => {
    const held = doing(fresh, {
      do: 'act',
      action: { do: 'set', thing: 'room/panel', control: 'input', to: '1' },
    });
    expect(held.log.at(-1)?.reply.is).toBe('held');
    expect(left(held)).toBe(10);
  });

  it.each(ticket.causes)('can be stopped before the cause is known: $round', ({ id }) => {
    const run = doing(start(ticket, id, 'hints'), ...(ticket.clock?.ways ?? []).map(check));
    expect(time(ticket, run)?.began).toBe(true);
    expect(run.named).toBeNull();
    expect(run.world).toEqual(start(ticket, id, 'hints').world);
    expect(left(doing(run, check('restart')))).toBe(left(run));
  });

  it('runs out without ending anything', () => {
    const late = doing(fresh, check('restart'), check('restart'), check('restart'));
    expect(time(ticket, late)).toEqual({ left: -2, began: false });
    const done = doing(
      late,
      check('panel'),
      check('cable-ends'),
      { do: 'name', cause: 'panel-input', proof: ['wrong-input'] },
      { do: 'fix', fix: 'press-1' },
    );
    expect(time(ticket, done)).toEqual({ left: -3.5, began: true });
    const closed = doing(done, check('screen'), { do: 'close' });
    expect(closed.closed).toBe(true);
    expect(known(closed)).toContain('wrong-input');
  });

  it('shows in the review where the minutes went, up to when the class could start', () => {
    const run = doing(fresh, check('panel'), check('room-pc'), check('restart'));
    const { lines, time: end } = review(ticket, run);
    expect(lines.map(({ minutes }) => minutes)).toEqual([0.5, 3, 0]);
    expect(end).toEqual({ left: 6.5, began: true });
  });
});
