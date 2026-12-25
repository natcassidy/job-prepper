import { describe, expect, it } from 'vitest';
import { ticket } from '../tickets/cant-connect-from-home';
import { forClaude } from './claude';
import { hint } from './moves';
import { checkOf, type Event, play, type Run, start } from './run';

// SPOILERS: this plays the second ticket.

const doing = (run: Run, ...events: Event[]) =>
  events.reduce((each, event) => play(ticket, each, event), run);
const check = (id: string): Event => ({ do: 'act', action: checkOf(ticket, id).action });
const name = (cause: string, ...proof: string[]): Event => ({ do: 'name', cause, proof });
const type = (command: string, on = 'caller'): Event => ({
  do: 'act',
  action: { do: 'run', on, command },
  typed: true,
});

describe('proof that isn’t complete', () => {
  const cause = 'untrusted-issuer';
  const run = doing(start(ticket, cause, 'hints'), check('roots'), check('connect'));

  it('asks about the way the learner has started on, not the shortest one', () => {
    const thin = doing(run, name(cause, 'roots-missing'));
    expect(thin.log.at(-1)?.reply).toEqual({
      is: 'thin',
      doubt: ticket.causes[1]?.doubts['says-untrusted'],
    });
    expect(doing(thin, name(cause, 'roots-missing', 'says-untrusted')).named).not.toBeNull();
  });

  it('takes who’s affected as the other half', () => {
    const asked = doing(start(ticket, cause, 'hints'), { do: 'ask', question: 'who' });
    const found = doing(asked, check('roots'), name(cause, 'roots-missing', 'only-elena'));
    expect(found.named).not.toBeNull();
  });

  it('gets hints about the proof, not the cause they already have', () => {
    const thin = doing(run, name(cause, 'roots-missing'));
    expect(hint(ticket, thin).says).toContain('You have the right cause.');
    const third = doing(thin, { do: 'hint' }, { do: 'hint' }, { do: 'hint' });
    expect(third.log.at(-1)?.reply).toMatchObject({
      says: expect.stringMatching(/^Add “Windows says/),
    });
  });
});

describe('typing the opposite of a change', () => {
  const solo = doing(
    start(ticket, 'wrong-name', 'solo'),
    check('certificate'),
    name('wrong-name', 'cert-wrong-name'),
  );
  const point = (to: string) => type(`Set-VpnConnection -Name "Centre VPN" -ServerAddress ${to}`);
  const goals: Event[] = ticket.goal.map(({ action }) => ({ do: 'act', action }));

  it('undoes it, so the ticket can close', () => {
    const run = doing(
      solo,
      point('vpn01.centre.test'),
      { do: 'fix', fix: 'new-certificate' },
      point('vpn.centre.test'),
    );
    expect(run.fixes.map(({ fix }) => fix)).toEqual(['new-certificate']);
    expect(doing(run, ...goals, { do: 'close' }).closed).toBe(true);
  });

  it('leaves the change in place when it’s typed as something else', () => {
    const run = doing(solo, point('vpn01.centre.test'), point('vpn02.centre.test'));
    expect(run.fixes).toHaveLength(2);
  });
});

it('copies a certificate for Claude in words, without the cause', () => {
  for (const { id, label, round } of ticket.causes) {
    const text = forClaude(ticket, doing(start(ticket, id, round), check('certificate')), '');
    expect(text).toContain('Issued to vpn');
    expect(text).toContain('Today is 2026-');
    expect(text).not.toContain(label);
  }
});
