import { describe, expect, it } from 'vitest';
import type { Ticket, World } from '../engine/contract';
import { attend } from '../engine/read';
import { review } from '../engine/review';
import { type Event, start } from '../engine/run';
import { ticket as locking } from '../tickets/account-keeps-locking';
import { ticket as refusing } from '../tickets/pc-wont-let-me-in';
import { behind, later, sources } from './lockout';
import { perform } from './perform';
import { whyRefused } from './signin';

// SPOILERS: this uses the faults of the fifth and sixth tickets.

function broken(ticket: Ticket, cause?: string): World {
  const world = structuredClone(ticket.healthy);
  ticket.causes.find(({ id }) => id === cause)?.change(world);
  return world;
}

function ran(world: World, on: string, ...commands: string[]): World {
  return commands.reduce((now, command) => perform(now, { do: 'run', on, command }).world, world);
}

function text(world: World, on: string, command: string): string {
  const { show } = perform(world, { do: 'run', on, command });
  return show.as === 'terminal' ? show.text : '';
}

const shown = (world: World, at: string) => JSON.stringify(perform(world, { do: 'look', at }).show);

function refusal(world: World, on: string, who: string) {
  const machine = world.machines?.[on];
  return machine && whyRefused(world, machine, who)?.why;
}

describe('signing in', () => {
  it.each([
    [undefined, undefined, undefined],
    ['trust-lost', 'no trust', 'no trust'],
    ['dead-socket', 'no domain', undefined],
    ['exam-rules', 'not allowed', 'not allowed'],
  ])('%s: Dana gets %s, and Priya gets %s', (cause, dana, priya) => {
    const world = broken(refusing, cause);
    expect(refusal(world, 'room12', 'dana')).toBe(dana);
    expect(refusal(world, 'room12', 'priya')).toBe(priya);
    expect(refusal(world, 'student', 'dana')).toBeUndefined();
  });

  it('is refused for a locked or disabled account, except where the PC goes by memory', () => {
    const world = broken(refusing);
    const accounts = world.machines?.dc01?.accounts;
    if (accounts?.dana && accounts.priya) {
      accounts.dana.enabled = false;
      accounts.priya.locked = true;
    }
    expect(refusal(world, 'room12', 'dana')).toBe('disabled');
    expect(refusal(world, 'room12', 'priya')).toBe('locked');
    if (world.machines?.room12) world.machines.room12.socket = '12-07';
    expect(refusal(world, 'room12', 'priya')).toBeUndefined();
  });

  it('shows no network everywhere when the cable goes nowhere', () => {
    const world = broken(refusing, 'dead-socket');
    expect(text(world, 'room12', 'ipconfig')).toContain('Media disconnected');
    expect(text(world, 'room12', 'ipconfig /all')).not.toContain('IPv4 Address');
    expect(text(world, 'room12', 'ping 10.20.0.11')).toContain('General failure');
    expect(text(world, 'room12', 'nltest /dsgetdc:centre.test')).toContain('1355');
    // We found no example of what these print, so a note says so and nothing is made up.
    for (const command of [
      'Get-NetIPConfiguration',
      'Resolve-DnsName lms.centre.test',
      'Test-ComputerSecureChannel',
    ]) {
      const { show, note } = perform(world, { do: 'run', on: 'room12', command });
      expect(show, command).toEqual({ as: 'terminal', text: '' });
      expect(note, command).toBeTruthy();
    }
    expect(shown(world, 'room12/browser/lms.centre.test')).toContain('ERR_INTERNET_DISCONNECTED');
    expect(shown(world, 'room12/browser/any-other-site')).toContain('ERR_INTERNET_DISCONNECTED');
    expect(shown(world, 'room12/network socket')).toContain('is off');
    expect(text(world, 'student', 'ipconfig')).toContain('10.20.12.20');
  });
});

describe('the domain and its computers', () => {
  it('repairs the trust only with an account the domain knows', () => {
    const world = broken(refusing, 'trust-lost');
    const repair = 'Test-ComputerSecureChannel -Repair';
    expect(text(world, 'room12', 'Test-ComputerSecureChannel')).toBe('False');
    expect(ran(world, 'room12', repair)).toBe(world);
    const fixed = ran(world, 'room12', `${repair} -Credential CENTRE\\support`);
    expect(text(fixed, 'room12', 'Test-ComputerSecureChannel')).toBe('True');
  });

  it('gives a computer new rules when it restarts, and not before', () => {
    const world = broken(refusing, 'exam-rules');
    const moved = ran(
      world,
      'dc01',
      'Move-ADObject -Identity "CN=RM12-TEACH,OU=Exam PCs,DC=centre,DC=test" -TargetPath "OU=Teaching PCs,DC=centre,DC=test"',
    );
    expect(text(moved, 'dc01', 'Get-ADComputer RM12-TEACH')).toContain('OU=Teaching PCs');
    expect(shown(moved, 'room12/sign-in rules')).toContain('Exam candidates');
    expect(refusal(moved, 'room12', 'dana')).toBe('not allowed');
    const restarted = ran(moved, 'room12', 'Restart-Computer');
    expect(shown(restarted, 'room12/sign-in rules')).not.toContain('Exam candidates');
    expect(refusal(restarted, 'room12', 'dana')).toBeUndefined();
  });

  it('says so when nothing has that name', () => {
    const world = broken(refusing);
    for (const command of [
      'Get-ADComputer RM99',
      'Get-ADUser nobody',
      'Unlock-ADAccount nobody',
      'Move-ADObject -Identity "CN=RM99,DC=centre,DC=test" -TargetPath "OU=Exam PCs,DC=centre,DC=test"',
    ]) {
      expect(text(world, 'dc01', command)).toContain('Cannot find an object with identity');
    }
  });
});

describe('an account that keeps locking', () => {
  it.each([
    ['left-signed-in', 'RM12-TEACH', 'session'],
    ['saved-old', 'LT-PRIYA', 'saved'],
    ['old-phone', 'MAIL01', 'phone'],
  ])('%s: the domain hears it from %s', (cause, from, how) => {
    const world = broken(locking, cause);
    expect(sources(world, 'priya')).toEqual([{ from, how }]);
    const log = text(
      world,
      'dc01',
      "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740} -MaxEvents 1 | fl Message",
    );
    expect(log).toMatch(new RegExp(`Caller Computer Name: +${from}`));
  });

  it('counts only passwords from three changes ago or more', () => {
    const account = {
      name: 'Priya',
      enabled: true,
      locked: false,
      passwords: ['2026-10-04T08:00', '2026-10-03T08:00', '2026-10-02T08:00', '2026-10-01T08:00'],
    };
    expect(behind(account, '2026-10-04T09:00')).toBe(0);
    expect(behind(account, '2026-10-02T09:00')).toBe(2);
    expect(behind(account, '2026-10-01T09:00')).toBe(3);
  });

  it('locks again after an unlock, and writes it down, until the source is gone', () => {
    const world = broken(locking, 'left-signed-in');
    const count = (each: World) =>
      each.machines?.dc01?.noted?.filter(({ id, who }) => id === 4740 && who === 'priya').length;
    const again = ran(world, 'dc01', 'Unlock-ADAccount priya');
    expect(again.machines?.dc01?.accounts?.priya?.locked).toBe(true);
    expect(count(again)).toBe((count(world) ?? 0) + 1);
    expect(again.now).toBe(later(world.now, 30));

    const quiet = ran(again, 'room12', 'logoff 2');
    expect(quiet.machines?.dc01?.accounts?.priya?.locked).toBe(true);
    const open = ran(quiet, 'dc01', 'Unlock-ADAccount priya');
    expect(open.machines?.dc01?.accounts?.priya?.locked).toBe(false);
    expect(count(open)).toBe(count(again));
  });

  it('won’t sign out the person at the screen', () => {
    const world = broken(locking, 'left-signed-in');
    expect(ran(world, 'room12', 'logoff 3')).toBe(world);
    expect(text(world, 'room12', 'quser')).toMatch(/priya +2 +Disc/);
    expect(text(world, 'room12', 'quser priya')).not.toContain('marcus');
    expect(text(ran(world, 'room12', 'logoff 2'), 'room12', 'quser priya')).toContain('No User');
  });

  it('lists a saved password the same way in both places, and never shows it', () => {
    const world = broken(locking, 'saved-old');
    expect(text(world, 'caller', 'cmdkey /list')).toContain('files01');
    expect(shown(world, 'caller/saved passwords')).toContain('files01');
    const gone = ran(world, 'caller', 'cmdkey /delete:files01');
    expect(text(gone, 'caller', 'cmdkey /list')).toContain('NONE');
    expect(shown(gone, 'caller/saved passwords')).toContain('Nothing saved');
  });

  it('takes mail off only the phone that’s refused', () => {
    const world = broken(locking, 'old-phone');
    const { world: after } = perform(world, {
      do: 'set',
      thing: 'mail01/phones',
      control: 'priya',
      to: 'removed',
    });
    expect(shown(after, 'mail01/mail log')).toContain('August 2026');
    expect(shown(after, 'mail01/mail log')).not.toContain('Refused');
  });
});

describe('the domain’s rules', () => {
  const move =
    'Move-ADObject -Identity "CN=RM12-TEACH,OU=Exam PCs,DC=centre,DC=test" -TargetPath "OU=Teaching PCs,DC=centre,DC=test"';

  it('reach a PC when it restarts or is told to fetch them, and not before', () => {
    const moved = ran(broken(refusing, 'exam-rules'), 'dc01', move);
    expect(refusal(moved, 'room12', 'dana')).toBe('not allowed');
    expect(refusal(ran(moved, 'room12', 'Restart-Computer'), 'room12', 'dana')).toBeUndefined();
    expect(refusal(ran(moved, 'room12', 'gpupdate'), 'room12', 'dana')).toBeUndefined();
  });

  it('can’t be fetched without a domain controller', () => {
    const world = broken(refusing, 'dead-socket');
    const { world: after, changed } = perform(world, {
      do: 'run',
      on: 'room12',
      command: 'gpupdate',
    });
    expect(changed).toBe(false);
    expect(after).toEqual(world);
  });

  it('says what’s left when only the first half of the fix was typed', () => {
    let run = start(refusing, 'exam-rules', 'solo');
    const send = (...events: Event[]) => {
      for (const event of events) run = attend(refusing, run, event);
    };
    const look = (at: string): Event => ({ do: 'act', action: { do: 'look', at }, typed: true });
    const type = (on: string, command: string): Event => ({
      do: 'act',
      action: { do: 'run', on, command },
      typed: true,
    });
    send(look('room12/sign-in rules'), type('dc01', 'Get-ADComputer RM12-TEACH'));
    send({ do: 'name', cause: 'exam-rules', proof: ['exam-only', 'filed-exam'] });
    expect(run.named).toBeTruthy();
    send(type('dc01', move), look('room12/sign in as/dana'), { do: 'hint' }, { do: 'hint' });
    expect(run.log.at(-1)?.reply).toMatchObject({
      says: expect.stringContaining('hasn’t picked up its new rules'),
    });
    send(type('room12', 'gpupdate'));
    for (const { action } of refusing.goal) send({ do: 'act', action });
    send({ do: 'close' });
    expect(run.closed).toBe(true);
    const moved = review(refusing, run).lines.find(({ command }) => command === move);
    expect(moved?.aside).toContain('hasn’t picked up its new rules');
  });
});
