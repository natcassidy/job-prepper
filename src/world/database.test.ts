import { describe, expect, it } from 'vitest';
import type { World } from '../engine/contract';
import { teach } from '../engine/learn';
import { ticket } from '../tickets/login-error';
import { perform } from './perform';
import { answering } from './vpn';

// SPOILERS: this breaks the database in each of the ways the fourth ticket does.

const DB = '10.20.4.40';

function broken(cause?: string): World {
  const world = structuredClone(ticket.healthy);
  ticket.causes.find(({ id }) => id === cause)?.change(world);
  return world;
}

function ran(world: World, ...commands: string[]): World {
  return commands.reduce(
    (now, command) => perform(now, { do: 'run', on: 'db01', command }).world,
    world,
  );
}

function text(world: World, command: string, on = 'db01'): string {
  const { show } = perform(world, { do: 'run', on, command });
  return show.as === 'terminal' ? show.text : '';
}

const answers = (world: World, on: string, port = 1433) => {
  const machine = world.machines?.[on];
  return !!machine && !!answering(world, machine, DB, port);
};

describe('one symptom, three causes', () => {
  it.each([
    [undefined, true, true],
    ['port-blocked', false, true],
    ['service-off', false, false],
    ['other-port', false, false],
  ])('%s: from the web server %s, on the database server %s', (cause, site, itself) => {
    expect(answers(broken(cause), 'lms01')).toBe(site);
    expect(answers(broken(cause), 'db01')).toBe(itself);
  });

  it('all look the same from the web server', () => {
    const seen = ticket.causes.map(({ id }) =>
      text(broken(id), `Test-NetConnection ${DB} -Port 1433`, 'lms01'),
    );
    expect(new Set(seen).size).toBe(1);
    expect(seen[0]).toMatch(/PingSucceeded\s+: True/);
    expect(seen[0]).toMatch(/TcpTestSucceeded\s+: False/);
  });
});

describe('the firewall', () => {
  it('lets in only the address and port a rule names', () => {
    const rule =
      'New-NetFirewallRule -DisplayName Site -Direction Inbound -Protocol TCP -Action Allow';
    const blocked = broken('port-blocked');
    expect(answers(ran(blocked, `${rule} -LocalPort 1433`), 'lms01')).toBe(true);
    expect(answers(ran(blocked, `${rule} -LocalPort 1434`), 'lms01')).toBe(false);
    const site = ran(blocked, `${rule} -LocalPort 1433 -RemoteAddress 10.20.4.32`);
    expect(answers(site, 'lms01')).toBe(true);
    expect(answers(site, 'other')).toBe(false);
  });

  it('stops nothing once it’s off', () => {
    const off = ran(broken('port-blocked'), 'Set-NetFirewallProfile -All -Enabled False');
    expect(answers(off, 'lms01')).toBe(true);
    expect(answers(off, 'other')).toBe(true);
  });
});

describe('the service', () => {
  it('won’t start while it’s disabled, and says so', () => {
    const world = broken('service-off');
    expect(text(world, 'Start-Service MSSQLSERVER')).toContain(
      "Service 'SQL Server (MSSQLSERVER) (MSSQLSERVER)' cannot be started",
    );
    expect(answers(ran(world, 'Start-Service MSSQLSERVER'), 'db01')).toBe(false);
    const set = 'Set-Service MSSQLSERVER -StartupType Automatic';
    expect(answers(ran(world, set), 'db01')).toBe(false);
    expect(answers(ran(world, set, 'Restart-Service MSSQLSERVER'), 'lms01')).toBe(true);
  });

  it('reads a new port only when it starts', () => {
    const world = broken('other-port');
    expect(answers(world, 'db01', 14330)).toBe(true);
    const set = perform(world, {
      do: 'set',
      thing: 'db01/database',
      control: 'port',
      to: '1433',
    }).world;
    expect(answers(set, 'db01')).toBe(false);
    expect(answers(ran(set, 'Restart-Service MSSQLSERVER -Force'), 'lms01')).toBe(true);
  });
});

describe('a port test from another angle', () => {
  const facts = (cause: string, on: string, command: string) =>
    teach(ticket, perform(broken(cause), { do: 'run', on, command }).observed, []);

  it('notes that the server is on when only the port fails', () => {
    expect(facts('service-off', 'lms01', `Test-NetConnection ${DB} -Port 1433`)).toContain(
      'server-awake',
    );
  });

  it('notes that the port in use answers on the server itself', () => {
    expect(facts('other-port', 'db01', 'Test-NetConnection db01 -Port 14330')).toContain(
      'other-answers',
    );
  });

  it('says nothing about rules when the firewall is off', () => {
    const off = ran(broken('port-blocked'), 'Set-NetFirewallProfile -All -Enabled False');
    const { observed } = perform(off, { do: 'look', at: 'db01/firewall' });
    expect(teach(ticket, observed, [])).toEqual([]);
  });

  it('crosses no router to reach the server next to it', () => {
    expect(text(broken(), `ping ${DB}`, 'lms01')).toContain('TTL=128');
    expect(text(broken(), `ping ${DB}`, 'caller')).toContain('TTL=127');
  });
});

describe('the event log', () => {
  it('names the port in use, and changes when the service restarts', () => {
    const read = 'Get-WinEvent -ProviderName MSSQLSERVER | Format-List TimeCreated, Message';
    expect(text(broken('other-port'), read)).toContain(
      "Server is listening on [ 'any' <ipv4> 14330] accept sockets 1.",
    );
    const fixed = perform(broken('other-port'), {
      do: 'set',
      thing: 'db01/database',
      control: 'port',
      to: '1433',
    }).world;
    expect(text(fixed, read)).toContain('14330');
    expect(text(ran(fixed, 'Restart-Service MSSQLSERVER'), read)).not.toContain('14330');
  });

  it('ends with the stop when nothing has started since', () => {
    const read = 'Get-WinEvent -LogName Application -MaxEvents 1 | Format-List Message';
    expect(text(broken('service-off'), read)).toContain("in response to a 'stop' request");
  });

  it('groups by who wrote it, and takes a filter', () => {
    const all = text(broken(), 'Get-WinEvent -LogName Application');
    expect(all).toContain('ProviderName: MSSQLSERVER');
    const one = text(broken(), "Get-WinEvent -FilterHashtable @{LogName='Application'; Id=17126}");
    expect(one).toContain('ready for client connections');
    expect(one).not.toContain('listening on');
  });
});
