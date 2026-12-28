import { describe, expect, it } from 'vitest';
import type { Action, World } from '../engine/contract';
import { ticket } from '../tickets/account-keeps-locking';
import { type } from './console';
import { behind, locks } from './passwords';
import { perform } from './perform';

const [first = '', monday = '', given = '', chosen = ''] = [
  '2026-03-17T08:20',
  '2026-09-14T08:47',
  '2026-09-15T09:05',
  '2026-09-15T09:09',
];

/** Priya after her week, with one of the places holding the password from this moment. */
function worldWith(change: { session?: string; saved?: string; phone?: string }): World {
  const world = structuredClone(ticket.healthy);
  const { dc01, pc03, caller } = world.machines ?? {};
  const priya = dc01?.accounts?.priya;
  if (priya) priya.passwords = [first, monday, given, chosen];
  if (pc03?.sessions?.[0] && change.session) pc03.sessions[0].since = change.session;
  if (caller?.savedPasswords?.[0] && change.saved) caller.savedPasswords[0].since = change.saved;
  if (world.phones?.priya && change.phone) world.phones.priya.since = change.phone;
  return world;
}
const say = (world: World, on: string, command: string) => type(world, on, command);
const look = (world: World, at: string) => perform(world, { do: 'look', at });
const friday = '2026-09-11T15:40';

describe('an old password that something still uses', () => {
  it('locks the account only when it’s more than two passwords old', () => {
    expect(locks(worldWith({}), 'priya')).toBeUndefined();
    expect(locks(worldWith({ session: '2026-09-15T09:07' }), 'priya')).toBeUndefined();
    expect(locks(worldWith({ session: '2026-09-14T10:00' }), 'priya')).toBeUndefined();
    expect(locks(worldWith({ session: friday }), 'priya')).toMatchObject({ from: 'RM12-PC03' });
    expect(behind(worldWith({}), 'priya', friday)).toBe(3);
  });

  it('is logged under the computer that passed it on, and a phone’s goes through the mail server', () => {
    expect(locks(worldWith({ saved: friday }), 'priya')).toMatchObject({ from: 'LT-PRIYA' });
    expect(locks(worldWith({ phone: friday }), 'priya')).toMatchObject({ from: 'MAIL01' });
  });

  it('never locks anyone when the domain has been told not to', () => {
    const world = worldWith({ phone: friday });
    say(
      world,
      'dc01',
      'Set-ADDefaultDomainPasswordPolicy centre.test -LockoutThreshold 0',
    ).change?.(world);
    expect(locks(world, 'priya')).toBeUndefined();
    expect(say(world, 'dc01', 'Get-ADDefaultDomainPasswordPolicy').text).toMatch(
      /LockoutThreshold\s+: 0/,
    );
  });

  it('locks it again after unlocking, until that place is put right', () => {
    const world = worldWith({ session: friday });
    const later = () => look(world, 'dc01/later/priya').observed;
    expect(later()).toMatchObject([{ ok: false }]);
    say(world, 'pc03', 'logoff 2').change?.(world);
    expect(say(world, 'pc03', 'quser').text).toBe('No User exists for *');
    expect(later()).toMatchObject([{ ok: true }]);
  });
});

describe('the ways to see it', () => {
  it('shows a saved password without its age in cmdkey, and with it in Credential Manager', () => {
    const world = worldWith({ saved: '2026-08-20T11:14' });
    const listed = say(world, 'caller', 'cmdkey /list');
    expect(listed.text).toContain('Domain:target=files01');
    expect(listed.text).not.toContain('2026-08');
    expect(JSON.stringify(look(world, 'caller/credentials').show)).toContain('Modified 2026-08-20');
    expect(look(world, 'caller/files').observed).toMatchObject([{ ok: false }]);
    say(world, 'caller', 'cmdkey /delete:files01').change?.(world);
    expect(say(world, 'caller', 'cmdkey /list').text).toContain('* NONE *');
    expect(look(world, 'caller/files').observed).toMatchObject([{ ok: true }]);
  });

  it('writes a lockout as an event of several lines, and a table shows only the first', () => {
    const world = structuredClone(ticket.healthy);
    ticket.causes[0]?.change(world);
    const asked = "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740}";
    const table = say(world, 'dc01', asked);
    expect(table.text).toContain('A user account was locked out....');
    expect(table.text).not.toContain('RM12-PC03');
    expect(table.observed).toHaveLength(0);
    expect(table.note).toContain('Format-List');
    const list = say(world, 'dc01', `${asked} | fl TimeCreated, Message`);
    expect(list.text).toMatch(/Caller Computer Name:\tRM12-PC03/);
    expect(list.observed).toHaveLength(3);
  });

  it('turns a good phone away too while the account is locked', () => {
    const world = structuredClone(ticket.healthy);
    ticket.causes[0]?.change(world);
    const log = JSON.stringify(look(world, 'mail01/phone log').show);
    expect(log).toContain('10:20: 401, 10:15: 401, 10:10: 401, 10:05: 200, 10:00: 200');
    expect(log).toContain('User=marcus');
  });

  it('keeps what the log said about a phone, and adds that it’s let in now', () => {
    let world = structuredClone(ticket.healthy);
    ticket.causes[2]?.change(world);
    const log = () => JSON.stringify(look(world, 'mail01/phone log').show);
    expect(log()).toContain('10:20: 401, 10:15: 401, 10:10: 401, 10:05: 401, 10:00: 401');
    const typed = { do: 'set', thing: 'phone/priya', control: 'password', to: 'the new one' };
    world = perform(world, typed as Action).world;
    expect(log()).toContain('10:20: 401, 10:15: 401');
    expect(JSON.stringify(look(world, 'caller/phone').show)).toContain('None yet');
    say(world, 'dc01', 'Unlock-ADAccount priya').change?.(world);
    expect(log()).toContain('10:20: 200, 10:15: 401');
    expect(look(world, 'mail01/phone log').observed[0]).toMatchObject({ has: 'just now' });
  });

  it('unlocks an account, finds locked ones, and asks for a new password when it’s reset', () => {
    const world = structuredClone(ticket.healthy);
    ticket.causes[0]?.change(world);
    expect(say(world, 'dc01', 'Search-ADAccount -LockedOut').text).toContain('priya');
    say(world, 'dc01', 'Unlock-ADAccount priya').change?.(world);
    expect(say(world, 'dc01', 'Search-ADAccount -LockedOut').text).not.toContain('priya');
    const reset = 'Set-ADAccountPassword priya -Reset';
    expect(say(world, 'dc01', reset).change).toBeUndefined();
    say(world, 'dc01', `${reset} -NewPassword (Read-Host -AsSecureString)`).change?.(world);
    expect(behind(world, 'priya', chosen)).toBe(1);
  });
});
