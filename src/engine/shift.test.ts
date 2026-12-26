import { describe, expect, it } from 'vitest';
import { ticket as app } from '../tickets/app-died-overnight';
import { ticket as projector } from '../tickets/blank-projector';
import { ticket as vpn } from '../tickets/cant-connect-from-home';
import { ticket as folder } from '../tickets/missing-folder';
import type { Stuck, Ticket } from './contract';
import { causeOf, checkOf, type Event } from './run';
import { begin, callOf, judge, minute, over, ring, type Shift, stateOf, took, work } from './shift';

// SPOILERS: this works two tickets to the end.

const calls: [Ticket, string][] = [
  [folder, 'moved'],
  [app, 'account-expired'],
  [projector, 'panel-input'],
];
const fresh = begin(
  calls.map(([ticket, cause]) => ({ ticket, cause, round: 'solo' })),
  '2026-03-09T09:00:00.000Z',
);

const doing = (shift: Shift, ticket: Ticket, ...events: Event[]) =>
  events.reduce((each, event) => work(ticket, each, event), shift);
const check = (ticket: Ticket, id: string): Event => ({
  do: 'act',
  action: checkOf(ticket, id).action,
});

/** Works one call as far as its fix, by way of the worked example, and proves it. */
function solve(shift: Shift, ticket: Ticket): Shift {
  const cause = causeOf(ticket, callOf(shift, ticket.id)?.cause ?? '');
  return doing(
    shift,
    ticket,
    ...cause.path.map((move): Event => {
      if ('ask' in move) return { do: 'ask', question: move.ask };
      if ('check' in move) return check(ticket, move.check);
      return { do: 'mark', step: move.mark, as: move.as };
    }),
    { do: 'name', cause: cause.id, proof: cause.provenBy[0] ?? [] },
    ...(cause.solvedBy[0] ?? []).map((fix): Event => ({ do: 'fix', fix })),
    ...ticket.goal.map(({ action }): Event => ({ do: 'act', action })),
  );
}

describe('one clock for three calls', () => {
  it('stands still for a question', () => {
    const asked = doing(fresh, folder, { do: 'ask', question: folder.questions[0]?.id ?? '' });
    expect(minute(asked)).toBe(0);
    expect(callOf(asked, folder.id)?.began).toBeUndefined();
    expect(callOf(asked, folder.id)?.touched).toBe(0);
  });

  it('takes a minute for a look and two for a change, and nothing for a mistake in typing', () => {
    const looked = doing(fresh, app, check(app, 'app-log'));
    expect(minute(looked)).toBe(1);
    const mistyped = doing(looked, app, {
      do: 'act',
      action: { do: 'run', on: 'app01', command: 'Get-Servise' },
      typed: true,
    });
    expect(minute(mistyped)).toBe(1);
    const helped = doing(mistyped, app, {
      do: 'act',
      action: { do: 'run', on: 'app01', command: 'help Get-Service' },
      typed: true,
    });
    expect(minute(helped)).toBe(1);
    const log = callOf(solve(fresh, app), app.id)?.run?.log ?? [];
    const changes = log.filter(({ reply }) => reply.is === 'fixed');
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.map((entry) => took(app, entry))).toEqual(changes.map(() => 2));
  });

  it('counts the minutes on one call against the class that waits on another', () => {
    const later = doing(fresh, app, check(app, 'app-log'), check(app, 'app-log'));
    const before = stateOf(projector, callOf(fresh, projector.id) as Shift['calls'][number]);
    expect(before).toEqual({ is: 'waiting' });
    const asked = doing(later, projector, {
      do: 'ask',
      question: projector.questions[0]?.id ?? '',
    });
    const now = stateOf(projector, callOf(asked, projector.id) as Shift['calls'][number]);
    expect(now).toEqual({ is: 'heard', left: 10 - minute(later) });
  });

  it('makes one stretch of the minutes spent on one call in a row', () => {
    const shift = doing(
      doing(fresh, app, check(app, 'app-log'), check(app, 'app-log')),
      folder,
      check(folder, folder.steps[0]?.checks[0]?.id ?? ''),
    );
    expect(shift.spans).toEqual([
      { ticket: app.id, from: 0, to: 2 },
      { ticket: folder.id, from: 2, to: 3 },
    ]);
  });

  it('leaves the class clock alone once the class has started', () => {
    const going = solve(fresh, projector);
    const left = callOf(going, projector.id)?.left;
    const after = doing(going, app, check(app, 'app-log'), check(app, 'app-log'));
    expect(callOf(after, projector.id)?.run?.elsewhere).toBeUndefined();
    expect(callOf(after, projector.id)?.left).toBe(left);
  });
});

describe('callers who wait', () => {
  const looks = (n: number) => Array.from({ length: n }, () => check(app, 'app-log'));
  const rings = (shift: Shift, ticket: Ticket) =>
    ring(ticket, shift, callOf(shift, ticket.id) as Shift['calls'][number]);
  const ask = (ticket: Ticket): Event => ({ do: 'ask', question: ticket.questions[0]?.id ?? '' });

  it('try again after a while without a word, and stop once they’ve heard something', () => {
    const almost = doing(fresh, app, ...looks(6));
    expect(rings(almost, folder)).toBeNull();
    const late = doing(almost, app, ...looks(3));
    expect(rings(late, folder)).toEqual({ says: folder.shift.chases, at: 7 });
    expect(rings(doing(late, folder, ask(folder)), folder)).toBeNull();
  });

  it('don’t all call at the same moment', () => {
    const late = doing(fresh, app, ...looks(7));
    expect(rings(late, folder)).not.toBeNull();
    expect(rings(late, projector)).toBeNull();
  });

  it('call once more when the time comes, and don’t speak as if it hadn’t after that', () => {
    const three = begin(
      [
        { ticket: app, cause: 'account-expired', round: 'solo' },
        { ticket: vpn, cause: vpn.causes[0]?.id ?? '', round: 'solo' },
      ],
      fresh.at,
    );
    const asked = doing(doing(three, app, ...looks(35)), vpn, ask(vpn));
    expect(rings(doing(asked, app, ...looks(4)), vpn)).toBeNull();
    const begun = doing(asked, app, ...looks(5));
    expect(rings(begun, vpn)).toEqual({ says: vpn.shift.late, at: 40 });
    const again = doing(doing(begun, vpn, { do: 'open', step: '' }, ask(vpn)), app, ...looks(20));
    expect(rings(again, vpn)?.says).toBe(vpn.shift.late);
  });

  it('don’t call when people can work again', () => {
    const solved = doing(solve(fresh, folder), app, ...looks(12));
    expect(rings(solved, folder)).toBeNull();
  });
});

describe('when people can work again', () => {
  it('counts from the fix, and not from the last time the learner made sure', () => {
    const solved = solve(fresh, folder);
    const call = callOf(solved, folder.id);
    expect(folder.goal.length).toBeGreaterThan(0);
    expect(call?.going).toBe(minute(solved) - folder.goal.length);
    expect(call?.going).toBe(call?.mended);
  });
});

describe('how far a call has got', () => {
  const state = (shift: Shift, ticket: Ticket) =>
    stateOf(ticket, callOf(shift, ticket.id) as Shift['calls'][number]).is;

  it('goes from waiting to closed', () => {
    expect(state(fresh, folder)).toBe('waiting');
    const asked = doing(fresh, folder, { do: 'ask', question: folder.questions[0]?.id ?? '' });
    expect(state(asked, folder)).toBe('heard');
    const looked = doing(asked, folder, check(folder, folder.steps[0]?.checks[0]?.id ?? ''));
    expect(state(looked, folder)).toBe('begun');
    const solved = solve(fresh, folder);
    expect(state(solved, folder)).toBe('going');
    expect(state(doing(solved, folder, { do: 'close' }), folder)).toBe('closed');
  });

  it('is over when all three are written up', () => {
    expect(over(fresh)).toBe(false);
    expect(over({ ...fresh, calls: fresh.calls.map((call) => ({ ...call, run: null })) })).toBe(
      true,
    );
  });
});

describe('the look back', () => {
  /** A finished shift, one call after another: how many are stuck, how soon it matters, its minutes. */
  function judged(...rows: [Stuck['many'], number, number][]) {
    let from = 0;
    const stuck: Record<string, Stuck> = {};
    const shift: Shift = { ...fresh, calls: [], spans: [] };
    for (const [i, [many, by, minutes]] of rows.entries()) {
      const ticket = `call-${i + 1}`;
      stuck[ticket] = { many, by, says: '' };
      shift.calls.push({ ticket, cause: '', run: null, began: from, going: from + minutes });
      shift.spans.push({ ticket, from, to: from + minutes });
      from += minutes;
    }
    const { order, ours, waited, late, either } = judge(
      shift,
      ({ ticket }) => stuck[ticket] ?? { many: 'one', by: 0, says: '' },
    );
    const id = ({ call }: { call: { ticket: string } }) => call.ticket;
    return {
      order: order.map(id),
      ours: ours.map(id),
      waited: waited.map(({ sooner, than, minutes }) => [id(sooner), id(than), minutes]),
      late: late.map(({ each, minutes }) => [id(each), minutes]),
      either: either.map((pair) => pair.map(id)),
    };
  }

  it('puts a class about to start and everyone at once before a few who have time', () => {
    const { order, ours, waited } = judged(['some', 4000, 9], ['everyone', 0, 5], ['some', 10, 4]);
    expect(order).toEqual(['call-1', 'call-2', 'call-3']);
    expect(ours).toEqual(['call-3', 'call-2', 'call-1']);
    expect(waited).toEqual([
      ['call-2', 'call-1', 9],
      ['call-3', 'call-1', 9],
    ]);
  });

  it('takes either order when it’s close', () => {
    const { waited, either } = judged(['some', 10, 5], ['everyone', 0, 5], ['one', 4000, 5]);
    expect(waited).toEqual([]);
    expect(either).toEqual([['call-1', 'call-2']]);
  });

  it('says nothing about a minute or two', () => {
    expect(judged(['one', 0, 2], ['everyone', 0, 5], ['some', 10, 5]).waited).toEqual([]);
  });

  it('says who needed it sooner, even when the order was ours', () => {
    const { waited, late } = judged(['everyone', 0, 30], ['one', 40, 15], ['some', 4000, 5]);
    expect(waited).toEqual([]);
    expect(late).toEqual([['call-2', 5]]);
  });

  /** One person's small call, then everyone's, which works again after 12 minutes. */
  const between = (by: number, ...spans: Shift['spans']) => {
    const shift: Shift = {
      ...fresh,
      calls: [
        { ticket: 'small', cause: '', run: null, began: 0, going: 20 },
        { ticket: 'big', cause: '', run: null, began: 4, going: spans.at(-2)?.to ?? 0 },
      ],
      spans,
    };
    const stuck = (many: Stuck['many'], by: number): Stuck => ({ many, by, says: '' });
    return judge(shift, ({ ticket }) =>
      ticket === 'big' ? stuck('everyone', 0) : stuck('one', by),
    ).waited.map(({ minutes }) => minutes);
  };

  it('counts every minute until the pressing one works, also after they turned to it', () => {
    const spans = [
      { ticket: 'small', from: 0, to: 4 },
      { ticket: 'big', from: 4, to: 9 },
      { ticket: 'small', from: 9, to: 11 },
      { ticket: 'big', from: 11, to: 12 },
      { ticket: 'small', from: 12, to: 20 },
    ];
    expect(between(0, ...spans)).toEqual([6]);
  });

  it('doesn’t count turning to somebody whose time is nearly up', () => {
    const spans = [
      { ticket: 'big', from: 0, to: 28 },
      { ticket: 'small', from: 28, to: 36 },
      { ticket: 'big', from: 36, to: 40 },
      { ticket: 'small', from: 40, to: 41 },
    ];
    expect(between(40, ...spans)).toEqual([]);
    expect(between(0, ...spans)).toEqual([8]);
  });
});
