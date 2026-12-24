import { describe, expect, it } from 'vitest';
import type { World } from '../engine/contract';
import { ticket } from '../tickets/cant-connect-from-home';
import { type } from './console';
import { perform } from './perform';
import { decimal, failures, whyNot } from './vpn';

// SPOILERS: this breaks the VPN in each of the ways the second ticket does.

const VPN = 'vpn.centre.test';

function broken(cause: string): World {
  const world = structuredClone(ticket.healthy);
  ticket.causes.find(({ id }) => id === cause)?.change(world);
  return world;
}

function ran(world: World, ...commands: [on: string, command: string][]): World {
  return commands.reduce(
    (now, [on, command]) => perform(now, { do: 'run', on, command }).world,
    world,
  );
}

const why = (world: World, on = 'caller') => {
  const machine = world.machines?.[on];
  return machine && whyNot(world, machine)?.why;
};

describe('the three tests', () => {
  it.each([
    ['expired', 'expired', 'expired'],
    ['untrusted-issuer', 'untrusted', undefined],
    ['wrong-name', 'wrong name', 'wrong name'],
  ])('%s stops the caller, and the other laptop only if it should', (cause, caller, other) => {
    expect(why(broken(cause))).toBe(caller);
    expect(why(broken(cause), 'other')).toBe(other);
  });

  it('pass when nothing is wrong', () => {
    expect(why(ticket.healthy)).toBeUndefined();
  });

  it('go by the laptop’s own clock, in both directions', () => {
    const set = (to: string, world: World) =>
      perform(world, { do: 'set', thing: 'caller/clock', control: 'date', to }).world;
    expect(why(set('2026-03-08', broken('expired')))).toBeUndefined();
    expect(why(set('2024-01-01', ticket.healthy))).toBe('expired');
  });

  it('use the numbers Windows does', () => {
    expect(decimal(failures.expired.code)).toBe(-2146762495);
    expect(decimal(failures.untrusted.code)).toBe(-2146762487);
    expect(decimal(failures['wrong name'].code)).toBe(-2146762481);
  });
});

describe('trusting an issuer', () => {
  const add = (store: string): [string, string] => [
    'caller',
    `Import-Certificate -FilePath C:\\Temp\\CentreCA.cer -CertStoreLocation Cert:\\${store}\\Root`,
  ];

  it('counts for the VPN only in the computer’s own store', () => {
    const world = broken('untrusted-issuer');
    expect(why(ran(world, add('CurrentUser')))).toBe('untrusted');
    expect(why(ran(world, add('LocalMachine')))).toBeUndefined();
  });

  it('shows in one person’s list when it’s in the computer’s', () => {
    const list = 'Get-ChildItem Cert:\\CurrentUser\\Root';
    expect(type(ticket.healthy, 'caller', list).text).toContain('CN=Centre CA');
    expect(type(broken('untrusted-issuer'), 'caller', list).text).not.toContain('CN=Centre CA');
  });
});

it('a new certificate counts once it’s chosen and the service has restarted', () => {
  let world = broken('expired');
  const set = (thing: string, control: string) => {
    world = perform(world, { do: 'set', thing, control, to: VPN }).world;
  };
  set('vpn01/certificates', 'request');
  world = ran(world, ['vpn01', 'Restart-Service RemoteAccess']);
  expect(why(world)).toBe('expired');
  set('vpn01/rras', 'certificate');
  expect(why(world)).toBe('expired');
  world = ran(world, ['vpn01', 'Restart-Service RemoteAccess']);
  expect(why(world)).toBeUndefined();
});

describe('from home', () => {
  const say = (world: World, command: string, on = 'caller') => type(world, on, command).text;

  it('reaches what’s inside only while the VPN would connect', () => {
    const inside = 'Test-NetConnection 10.20.4.32 -Port 443';
    expect(say(ticket.healthy, inside)).toMatch(/TcpTestSucceeded +: True/);
    expect(say(broken('expired'), inside)).toMatch(/TcpTestSucceeded +: False/);
    expect(say(broken('expired'), inside, 'desk')).toMatch(/TcpTestSucceeded +: True/);
    expect(say(broken('expired'), 'Resolve-DnsName lms.centre.test')).toContain('does not exist');
  });

  it('reaches the VPN server whatever is wrong with its certificate', () => {
    for (const { id } of ticket.causes) {
      const world = broken(id);
      expect(say(world, `Test-NetConnection ${VPN} -Port 443`)).toMatch(/TcpTestSucceeded +: True/);
      expect(say(world, 'Get-Service RemoteAccess', 'vpn01')).toContain('Running');
    }
  });

  it('is on Wi-Fi, and a laptop that hasn’t joined doesn’t say it has', () => {
    const settings = say(broken('untrusted-issuer'), 'ipconfig /all');
    expect(settings).toContain('Wireless LAN adapter Wi-Fi:');
    expect(settings).not.toContain('centre.test');
    const domain = 'Get-ComputerInfo CsName, CsDomain, CsPartOfDomain';
    expect(say(broken('untrusted-issuer'), domain)).toContain('WORKGROUP');
    expect(say(ticket.healthy, domain)).toContain('centre.test');
  });
});

describe('the event log', () => {
  const log = 'Get-WinEvent -ProviderName RasClient';

  it('has the code for whatever the fault really is', () => {
    expect(type(broken('wrong-name'), 'caller', `${log} | fl`).text).toContain(
      'returned on failure is -2146762481.',
    );
    expect(type(ticket.healthy, 'caller', log).text).toContain('No events were found');
  });

  it('teaches nothing when the message is cut off or left out', () => {
    expect(type(broken('expired'), 'caller', log)).toMatchObject({ observed: [] });
    expect(type(broken('expired'), 'caller', `${log} | fl`).observed).toHaveLength(1);
    expect(type(broken('expired'), 'caller', `${log} | select Id`).observed).toEqual([]);
  });
});

it('says whether an account is locked only when it’s asked to', () => {
  const read = (command: string) => type(ticket.healthy, 'dc01', command);
  expect(read('Get-ADUser elena').text).not.toContain('LockedOut');
  expect(read('Get-ADUser elena').observed).toEqual([]);
  expect(read('Get-ADUser elena -Properties LockedOut').observed).toHaveLength(1);
  expect(read('Get-ADUser nobody').text).toContain('Cannot find an object with identity');
});
