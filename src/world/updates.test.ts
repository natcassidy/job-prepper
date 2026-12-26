import { describe, expect, it } from 'vitest';
import type { World } from '../engine/contract';
import { ticket } from '../tickets/app-died-overnight';
import { perform } from './perform';
import { wontStart } from './service';
import { PENDING } from './updates';

// SPOILERS: this breaks the app in each of the ways the eighth ticket does.

function broken(cause?: string): World {
  const world = structuredClone(ticket.healthy);
  ticket.causes.find(({ id }) => id === cause)?.change(world);
  return world;
}

const typed = (world: World, command: string, on = 'app01') =>
  perform(world, { do: 'run', on, command });

function text(world: World, command: string, on = 'app01'): string {
  const { show } = typed(world, command, on);
  return show.as === 'terminal' ? show.text : '';
}

const status = (world: World, on = 'app01') => world.machines?.[on]?.services?.Attendance;

describe('one symptom, three causes', () => {
  it.each([
    [undefined, undefined, undefined],
    ['update-breaks-it', 'crash', undefined],
    ['half-updated', 'waiting', undefined],
    ['account-expired', 'expired', 'expired'],
  ])('%s: the live server says %s, and the test server %s', (cause, live, test) => {
    const world = broken(cause);
    expect(wontStart(world, 'app01', 'Attendance')).toBe(live);
    expect(wontStart(world, 'app02', 'Attendance')).toBe(test);
    expect(status(world)).toBe(live ? 'Stopped' : 'Running');
    expect(status(world, 'app02')).toBe(test ? 'Stopped' : 'Running');
  });

  it('starts it again only to fail the same way, and writes that down', () => {
    for (const { id } of ticket.causes) {
      const world = broken(id);
      const after = typed(world, 'Start-Service Attendance').world;
      expect(status(after)).toBe('Stopped');
      const [last, before] = after.machines?.app01?.starts ?? [];
      expect(last?.failed).toBe(before?.failed);
      expect(last?.at).toBe(world.now);
    }
  });

  it('gives an error for an account that’s refused, and not for an app that stops by itself', () => {
    const error = 'Cannot start service Attendance';
    expect(text(broken('account-expired'), 'Start-Service Attendance')).toContain(error);
    expect(text(broken('update-breaks-it'), 'Start-Service Attendance')).toBe('');
  });
});

describe('a restart', () => {
  const pending = (world: World) => text(world, `Test-Path "${PENDING}"`);

  it('finishes an update that was waiting', () => {
    const world = broken('half-updated');
    expect(pending(world)).toBe('True');
    expect(text(world, 'DISM /Online /Get-Packages')).toContain('State : Install Pending');
    const after = typed(world, 'Restart-Computer').world;
    expect(pending(after)).toBe('False');
    expect(status(after)).toBe('Running');
    expect(text(after, 'Get-HotFix')).toContain('KB5990118');
  });

  it('is what takes an update off, once DISM has been told to', () => {
    const [remove] = ticket.fixes.find(({ id }) => id === 'remove-update')?.actions ?? [];
    if (remove?.do !== 'run') throw new Error('That fix has changed');
    const told = typed(broken('update-breaks-it'), remove.command).world;
    expect(pending(told)).toBe('True');
    expect(status(typed(told, 'Start-Service Attendance').world)).toBe('Stopped');
    const after = typed(told, 'Restart-Computer').world;
    expect(text(after, 'Get-HotFix')).not.toContain('KB5990117');
    expect(status(after)).toBe('Running');
  });

  it('leaves the update from the month before in its place', () => {
    const before = broken('update-breaks-it');
    expect(text(before, 'Get-HotFix')).not.toContain('KB5989902');
    const command =
      'DISM /Online /Remove-Package /PackageName:Package_for_RollupFix~31bf3856ad364e35~amd64~~26100.59117.1.8 /NoRestart';
    const after = typed(typed(before, command).world, 'Restart-Computer').world;
    expect(text(after, 'Get-HotFix')).toContain('KB5989902');
  });

  it('isn’t started by DISM behind anyone’s back', () => {
    const command =
      'DISM /Online /Remove-Package /PackageName:Package_for_RollupFix~31bf3856ad364e35~amd64~~26100.59117.1.8';
    const { changed, note } = typed(broken('update-breaks-it'), command);
    expect(changed).toBe(false);
    expect(note).toContain('/NoRestart');
  });
});

describe('a service’s own account', () => {
  it('shows up in a search for passwords that have expired', () => {
    const search = 'Search-ADAccount -PasswordExpired | Format-Table Name';
    expect(text(broken('account-expired'), search, 'dc01')).toContain('ttendance');
    expect(text(broken(), search, 'dc01')).toBe('');
  });

  it('doesn’t get a new password from a command that leaves it out', () => {
    const { changed, note } = typed(
      broken('account-expired'),
      'Set-ADAccountPassword svc-attendance -Reset',
      'dc01',
    );
    expect(changed).toBe(false);
    expect(note).toContain('-NewPassword');
  });

  it('needs the new password in both places', () => {
    const reset = typed(
      broken('account-expired'),
      'Set-ADAccountPassword svc-attendance -Reset -NewPassword (Read-Host "New password" -AsSecureString)',
      'dc01',
    ).world;
    expect(wontStart(reset, 'app01', 'Attendance')).toBe('wrong password');
    const given = perform(reset, {
      ...{ do: 'set', thing: 'app01/service', control: 'password', to: 'the new password' },
    }).world;
    expect(status(given)).toBe('Running');
    expect(status(given, 'app02')).toBe('Stopped');
  });

  it('keeps running when its password expires, until it’s started again', () => {
    const world = broken();
    const account = world.machines?.dc01?.accounts?.['svc-attendance'];
    if (account) account.passwords = ['2026-08-10T23:50'];
    expect(status(world)).toBe('Running');
    expect(status(typed(world, 'Restart-Service Attendance').world)).toBe('Stopped');
  });
});

describe('Get-WinEvent', () => {
  const world = broken('account-expired');

  it('takes more than one value, and a name with spaces in it', () => {
    const command =
      "Get-WinEvent -FilterHashtable @{LogName='System','Application'; ProviderName='Service Control Manager'; Id=7038,7000} | Format-List Id";
    const shown = text(world, command);
    expect(shown).toContain('7038');
    expect(shown).toContain('7000');
    expect(shown).not.toContain('6005');
  });

  it('counts a crash from the last restart', () => {
    const shown = text(
      broken('update-breaks-it'),
      "Get-WinEvent -ProviderName 'Service Control Manager' | Format-List Message",
    );
    expect(shown).toContain('It has done this 2');
    expect(shown).toContain('It has done this 1');
  });
});
