import { describe, expect, it } from 'vitest';
import { ticket as locking } from '../tickets/account-keeps-locking';
import { ticket as database } from '../tickets/login-error';
import { ticket } from '../tickets/site-wont-open';
import { forClaude } from './claude';
import type { Cause } from './contract';
import { fact } from './learn';
import { review } from './review';
import { checkOf, type Event, known, play, type Run, settled, start } from './run';

const look = (check: string): Event => ({ do: 'act', action: checkOf(ticket, check).action });
const typed = (command: string, on = 'caller'): Event => ({
  do: 'act',
  action: { do: 'run', on, command },
  typed: true,
});
const doing = (run: Run, ...events: Event[]) =>
  events.reduce((now, event) => play(ticket, now, event), run);

describe('equivalent commands', () => {
  // Commands the ticket never mentions, and the facts they have to teach anyway.
  it.each([
    ['old-record', 'ping lms.centre.test', 'answer-old'],
    ['old-record', 'Get-DnsClientCache', 'saved-old'],
    ['old-record', 'ipconfig /displaydns', 'saved-old'],
    ['old-record', 'Resolve-DnsName lms.centre.test -Server 10.20.0.10', 'server-old'],
    ['stale-own-entry', 'ping lms.centre.test', 'answer-old'],
    ['stale-own-entry', 'tnc lms.centre.test -Port 443', 'answer-old'],
    ['outside-dns', 'Get-DnsClientServerAddress', 'asks-outside'],
    ['outside-dns', 'gip', 'asks-outside'],
    ['outside-dns', 'nslookup lms.centre.test', 'asks-outside'],
  ])('%s: %s', (cause, command, teaches) => {
    const run = doing(start(ticket, cause, 'solo'), typed(command));
    expect(known(run)).toContain(teaches);
  });
});

describe('looking back', () => {
  const solo = doing(
    start(ticket, 'outside-dns', 'solo'),
    { do: 'mark', step: 'network', as: 'working' },
    look('lookup'),
    look('lookup'),
    typed('nonsense'),
    typed('Get-Service nothing-like-it', 'dns01'),
    typed('help'),
    look('ask-server'),
    look('dns-servers'),
    { do: 'name', cause: 'site-down', proof: ['server-right'] },
    { do: 'name', cause: 'outside-dns', proof: ['asks-outside', 'server-right'] },
  );
  const { lines, checks, wrong } = review(ticket, solo);

  it('marks what decided it, and nothing else', () => {
    expect(lines.filter((line) => line.decided).map((line) => line.learned)).toEqual([
      ['server-right'],
      ['asks-outside'],
    ]);
  });

  it('says where it went the long way round', () => {
    expect(lines.flatMap((line) => line.aside ?? [])).toEqual([
      'You were right, but nothing in your notes showed it yet.',
      'You’d already seen this one.',
      'This console doesn’t have that command.',
      'Nothing in this went into your notes.',
      `That was a guess: your notes didn’t say yet. ${ticket.causes[2]?.notThese['site-down']?.says}`,
    ]);
    expect(checks).toBe(4);
    expect(wrong).toBe(1);
  });

  it('tells a note that proved it from one that only fits', () => {
    const run = ['change-list', 'port-from-site', 'port-on-db'].reduce(
      (now, id) => play(database, now, { do: 'act', action: checkOf(database, id).action }),
      start(database, 'port-blocked', 'hints'),
    );
    const named = play(database, run, {
      do: 'name',
      cause: 'port-blocked',
      proof: ['stopped-between', 'rules-replaced'],
    });
    expect(settled(database, named)).toEqual({
      proof: ['stopped-between'],
      leads: ['rules-replaced'],
    });
    const deciding = review(database, named).lines.filter((line) => line.decided);
    expect(deciding.map(({ entry }) => entry)).toEqual([1, 2]);
  });

  it('doesn’t count a line that printed nothing as a check', () => {
    const run = doing(
      start(ticket, 'outside-dns', 'solo'),
      typed('Get-ChildItem C:\\Certificates'),
      look('lookup'),
    );
    expect(review(ticket, run).checks).toBe(1);
  });

  it('traces a combined note back to both checks behind it', () => {
    const run = doing(
      start(ticket, 'old-record', 'guided'),
      look('lookup'),
      look('server-list'),
      look('ask-server'),
      { do: 'name', cause: 'old-record', proof: ['sent-to-old', 'server-old'] },
    );
    expect(review(ticket, run).lines.filter((line) => line.decided)).toHaveLength(3);
  });
});

/** Plays a cause's worked example, stopping after every move. */
function* moments(cause: Cause): Generator<Run> {
  let run = start(ticket, cause.id, cause.round);
  yield run;
  for (const move of cause.path) {
    if ('ask' in move) run = doing(run, { do: 'ask', question: move.ask });
    else if ('check' in move) run = doing(run, look(move.check));
    else run = doing(run, { do: 'mark', step: move.mark, as: move.as });
    yield run;
  }
}

describe('the text for Claude', () => {
  it.each(ticket.causes)('never holds the cause or an unfound note: $id', (cause) => {
    for (const run of moments(cause)) {
      const text = forClaude(ticket, run, 'Why?');
      for (const each of [...ticket.causes, ...ticket.decoys]) {
        expect(text).not.toContain(each.label);
      }
      for (const { id } of ticket.facts) {
        if (!known(run).includes(id)) expect(text).not.toContain(fact(ticket, id).note);
      }
      expect(text).not.toContain(cause.id);
      expect(text).toContain(cause.says);
      expect(text).toContain('Why?');
    }
  });
});

describe('looking back at the changes', () => {
  // SPOILERS: this names a cause of the fifth ticket.
  const asides = (...fixes: string[]) => {
    const run = fixes.reduce((now, fix) => play(locking, now, { do: 'fix', fix }), {
      ...start(locking, 'saved-password', 'hints'),
      named: { proof: [] },
    } as unknown as Run);
    return review(locking, run).lines.map((line) => line.aside);
  };

  it('says what was missing only while something was', () => {
    expect(asides('delete-saved', 'unlock')).toEqual([
      expect.stringContaining('still locked'),
      undefined,
    ]);
    expect(asides('unlock', 'delete-saved')).toEqual([
      expect.stringContaining('still offers'),
      undefined,
    ]);
  });
});
