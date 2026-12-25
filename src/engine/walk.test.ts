import { describe, expect, it } from 'vitest';
import { ticket as classroom } from '../tickets/blank-projector';
import { ticket as good } from '../tickets/site-wont-open';
import type { Cause, Fact, Ticket } from './contract';
import { type Rule, walk } from './walk';

/** A copy of a good ticket with one mistake planted in it. */
function plant(change: (ticket: Ticket) => void, into = good): Ticket {
  const { causes, ...rest } = into;
  const ticket: Ticket = {
    ...structuredClone(rest),
    causes: causes.map(({ change: fault, ...cause }) => ({
      ...structuredClone(cause),
      change: fault,
    })),
  };
  change(ticket);
  return ticket;
}

const cause = (ticket: Ticket, id: string) => ticket.causes.find((c) => c.id === id) as Cause;
const fact = (ticket: Ticket, id: string) => ticket.facts.find((f) => f.id === id) as Fact;

const mistakes: [Rule, string, (ticket: Ticket) => void][] = [
  [
    'shape',
    'a fact about a step that isn’t there',
    (t) => {
      fact(t, 'online').shows = { step: 'nowhere', state: 'working' };
    },
  ],
  [
    'shape',
    'a check with a mistyped command',
    (t) => {
      const check = t.steps[1]?.checks[0];
      if (check) check.action = { do: 'run', on: 'caller', command: 'Resolve-DnsNmae lms' };
    },
  ],
  [
    'healthy',
    'a cause that breaks nothing',
    (t) => {
      cause(t, 'old-record').change = () => {};
    },
  ],
  [
    'healthy',
    'a goal the healthy world fails',
    (t) => {
      t.healthy.listeners = [];
    },
  ],
  [
    'answers',
    'a question nobody answers',
    (t) => {
      delete cause(t, 'outside-dns').answers.when;
    },
  ],
  [
    'teaches',
    'a check on the path that teaches nothing',
    (t) => {
      delete fact(t, 'moved').when;
    },
  ],
  [
    'teaches',
    'a highlight that isn’t in the output',
    (t) => {
      fact(t, 'server-old').highlight = '10.20.4.51';
    },
  ],
  [
    'marks',
    'a mark with no evidence',
    (t) => {
      delete fact(t, 'online').shows;
    },
  ],
  [
    'proof',
    'a path that stops too soon',
    (t) => {
      const { path } = cause(t, 'stale-own-entry');
      path.splice(
        path.findIndex((move) => 'check' in move && move.check === 'own-list'),
        1,
      );
    },
  ],
  [
    'calls',
    'a fact that calls the broken step working',
    (t) => {
      fact(t, 'answer-old').shows = { step: 'dns', state: 'working' };
    },
  ],
  [
    'calls',
    'a fact that blames a healthy step',
    (t) => {
      fact(t, 'old-silent').shows = { step: 'firewall', state: 'broken' };
    },
  ],
  [
    'ruled-out',
    'another cause with no reason against it',
    (t) => {
      delete cause(t, 'old-record').notThese['site-down'];
    },
  ],
  [
    'proof',
    'a note that proves the cause, with nothing to say when it’s missing',
    (t) => {
      cause(t, 'old-record').doubts = {};
    },
  ],
  [
    'ruled-out',
    'a reason that rests on something nobody can see',
    (t) => {
      cause(t, 'old-record').notThese['site-down'] = { says: 'Trust us.', facts: ['other-right'] };
    },
  ],
  [
    'solution',
    'a solution that doesn’t work',
    (t) => {
      cause(t, 'outside-dns').solvedBy = [['clear-saved']];
    },
  ],
  [
    'solution',
    'a solution with a part it doesn’t need',
    (t) => {
      cause(t, 'outside-dns').solvedBy = [['reset-dns', 'clear-saved']];
    },
  ],
  [
    'other-fix',
    'a second safe fix nobody listed',
    (t) => {
      t.fixes.push({
        id: 'another-way',
        label: 'Type in the centre’s DNS server',
        actions: ['caller', 'other'].map((on) => ({
          do: 'run' as const,
          on,
          command: 'Set-DnsClientServerAddress Ethernet -ServerAddresses 10.20.0.10',
        })),
        risk: '',
        undo: '',
      });
    },
  ],
  [
    'after',
    'a note that calls the step broken when it’s been put right',
    (t) => {
      t.facts.push({
        id: 'record-exists',
        note: 'The DNS server has an address for the site',
        means: 'It has one now, and it had one before.',
        when: [{ topic: 'dns.answer', name: 'lms.centre.test', address: '10.20.4.32' }],
        shows: { step: 'dns', state: 'broken' },
      });
    },
  ],
  [
    'close',
    'a cure the app won’t let anyone keep',
    (t) => {
      const cure = t.fixes.find((fix) => fix.id === 'remove-own-entry');
      if (cure) cure.harm = 'It isn’t harmful at all.';
    },
  ],
];

describe('the walkthrough check', () => {
  it('passes a good ticket', () => {
    expect(walk(plant(() => {}))).toEqual([]);
  });

  it.each(mistakes)('%s: catches %s', (rule, _, change) => {
    expect(walk(plant(change)).map((problem) => problem.rule)).toContain(rule);
  });

  it.each<[string, (ticket: Ticket) => void]>([
    [
      'no way that gets the class going',
      (t) => {
        if (t.clock) t.clock.ways = ['spare'];
      },
    ],
    [
      'an example that takes longer than there is',
      (t) => {
        if (t.clock) t.clock.minutes = 4;
      },
    ],
  ])('class: catches %s', (_, change) => {
    expect(walk(plant(change, classroom)).map((problem) => problem.rule)).toContain('class');
  });
});
