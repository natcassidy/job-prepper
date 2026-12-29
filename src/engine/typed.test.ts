import { describe, expect, it } from 'vitest';
import { ticket as app } from '../tickets/app-died-overnight';
import { ticket as database } from '../tickets/login-error';
import { tickets } from '../tickets/shared/all';
import { given } from '../world/console';
import { perform } from '../world/perform';
import type { Action, Ticket } from './contract';
import { teach } from './learn';
import { hint } from './moves';
import { attend, readings } from './read';
import { review } from './review';
import { checkOf, type Event, nearly, play, proven, type Run, start, unwanted } from './run';

// SPOILERS: this fixes three of the tickets by typing.

const type = (on: string, command: string): Event => ({
  do: 'act',
  action: { do: 'run', on, command },
  typed: true,
});

/** A run whose cause has been named, so that changes count. */
function named(ticket: Ticket, round: 'guided' | 'hints' | 'solo'): Run {
  const cause = ticket.causes.find((each) => each.round === round);
  if (!cause) throw new Error(`${ticket.id} has no ${round} round`);
  return { ...start(ticket, cause.id, round), stage: 'fix', named: { proof: [] } };
}
const doing = (ticket: Ticket, run: Run, ...events: Event[]) =>
  events.reduce((each, event) => play(ticket, each, event), run);
const prove = (ticket: Ticket) =>
  ticket.goal.map(({ action }): Event => ({ do: 'act', action: action as Action }));

const rule = (from: string) =>
  type(
    'db01',
    `New-NetFirewallRule -DisplayName "SQL" -Direction Inbound -Protocol TCP -LocalPort 1433${from} -Action Allow`,
  );

describe('a typed fix', () => {
  it('is the one whose words were typed, when two of them end up the same', () => {
    const run = named(app, 'guided');
    const last = (command: string) => doing(app, run, type('app01', command)).fixes.at(-1)?.fix;
    const byText = (command: string) =>
      app.fixes.find(({ actions }) =>
        actions.some((each) => each.do === 'run' && each.command === command),
      )?.id;
    expect(last('Restart-Computer')).toBe(byText('Restart-Computer'));
    const begin = app.fixes.flatMap(({ actions }) =>
      actions.flatMap((each) =>
        each.do === 'run' && each.command.startsWith('Start-Service') ? [each.command] : [],
      ),
    )[0];
    expect(last(begin ?? '')).toBe(byText(begin ?? ''));
  });

  it('works with its limit left out, and can’t stay that way', () => {
    const run = named(database, 'guided');
    for (const open of ['', ' -RemoteAddress Any']) {
      const wide = doing(database, run, rule(open), ...prove(database));
      expect(unwanted(database, wide)?.says, open).toContain('-RemoteAddress');
      expect(proven(database, wide), open).toBe(false);
    }
    const right = doing(database, run, rule(' -RemoteAddress 10.20.4.32'), ...prove(database));
    expect(unwanted(database, right)).toBeUndefined();
    expect(proven(database, right)).toBe(true);
  });

  it('is said to be nearly there when only a value is wrong', () => {
    const run = named(database, 'guided');
    expect(nearly(database, run)).toBeUndefined();
    const off = doing(database, run, rule(' -RemoteAddress 10.20.4.40'));
    expect(nearly(database, off)).toMatchObject({ fix: { id: 'add-rule' }, done: 0 });
    // Trying it comes first. The hint is for when that didn't work.
    const tried = doing(database, off, ...prove(database).slice(0, 1));
    expect(hint(database, tried).says).toContain('Something in it isn’t right yet');
  });

  it('is said to be half done when one of its commands is missing', () => {
    const run = named(database, 'hints');
    const half = doing(
      database,
      run,
      type('db01', 'Set-Service -Name MSSQLSERVER -StartupType Automatic'),
    );
    expect(nearly(database, half)).toMatchObject({ done: 1 });
    const tried = doing(database, half, ...prove(database).slice(0, 1));
    expect(hint(database, tried).says).toContain('There’s a second part to it');
    const asked = [1, 2, 3].reduce((each) => play(database, each, { do: 'hint' }), tried);
    const last = asked.log.at(-1)?.reply;
    expect(JSON.stringify(last)).toContain('Start-Service');
    expect(JSON.stringify(last)).not.toContain('StartupType');
    const all = doing(database, half, type('db01', 'Start-Service MSSQLSERVER'));
    expect(nearly(database, all)).toBeUndefined();
  });
});

describe('the value given for an option', () => {
  it('is found however the option was shortened', () => {
    expect(given('New-NetFirewallRule -Remote 10.20.4.32', 'RemoteAddress')).toBe('10.20.4.32');
    expect(given('New-NetFirewallRule -LocalPort 1433', 'RemoteAddress')).toBeUndefined();
    expect(given('something else', 'RemoteAddress')).toBeUndefined();
  });
});

describe('a change list', () => {
  const lists = tickets.flatMap((ticket: Ticket) =>
    ticket.steps
      .flatMap(({ checks }) => checks)
      .filter(({ action }) => action.do === 'look' && !!ticket.healthy.documents?.[action.at])
      .map(({ id }) => ({ ticket, id, name: `${ticket.id}, ${id}` })),
  );

  it.each(lists)('never offers another round’s story: $name', ({ ticket, id }) => {
    const { action } = checkOf(ticket, id);
    const usual = teach(ticket, perform(ticket.healthy, action).observed, []);
    const said = ticket.causes.map((cause) => {
      const run = play(ticket, start(ticket, cause.id, cause.round), { do: 'act', action });
      return readings(ticket, run, 0);
    });
    const stories = said.flat().filter((each) => each.right && !usual.includes(each.id));
    for (const offered of said) {
      const wrong = offered.filter(({ right }) => !right).map(({ says }) => says);
      for (const { says } of stories) expect(wrong).not.toContain(says);
    }
  });
});

describe('looking back at a fix', () => {
  it('says whether the check that failed worked, each time', () => {
    const found = ['port-from-site', 'port-on-db']
      .map((id): Event => ({ do: 'act', action: checkOf(database, id).action }))
      .reduce(
        (run, event) => attend(database, run, event),
        start(database, 'port-blocked', 'guided'),
      );
    const run = doing(
      database,
      found,
      { do: 'name', cause: 'port-blocked', proof: ['stopped-between'] },
      ...prove(database).slice(0, 1),
      rule(' -RemoteAddress 10.20.4.32'),
      ...prove(database),
    );
    const outcomes = review(database, run).lines.flatMap(({ outcome }) => outcome ?? []);
    expect(outcomes).toEqual(['It still failed.', 'It worked.', 'It worked.']);
  });
});
