import { describe, expect, it } from 'vitest';
import type { Machine, World } from '../engine/contract';
import { ticket } from '../tickets/pc-wont-let-me-in';
import { type } from './console';
import { clockAfterPowerCut, signIn } from './domain';
import { perform } from './perform';

/** The classroom PC, with something changed on it. */
function worldWith(change: Partial<Machine>): World {
  const world = structuredClone(ticket.healthy);
  Object.assign(world.machines?.room12 ?? {}, change);
  return world;
}
const on = (world: World) => world.machines?.room12 as Machine;
const say = (world: World, command: string) => type(world, 'room12', command);
const site = (world: World, name = 'lms.centre.test') =>
  perform(world, { do: 'look', at: `room12/browser/${name}` }).observed[0];

describe('signing in to Windows', () => {
  it('asks the domain, and refuses everyone when the domain doesn’t accept the PC', () => {
    expect(signIn(ticket.healthy, on(ticket.healthy), 'dana')).toMatchObject({ saved: false });
    const world = worldWith({ trustLost: true });
    expect(signIn(world, on(world), 'priya').why).toBe('trust');
    expect(say(world, 'Test-ComputerSecureChannel').text).toBe('False');
  });

  it('counts as working only if she gets as far as the site', () => {
    const starts = (change: Partial<Machine>) =>
      perform(worldWith(change), { do: 'look', at: 'room12/start/dana/lms.centre.test' });
    expect(starts({}).observed).toMatchObject([{ ok: true }]);
    expect(starts({ trustLost: true }).observed).toMatchObject([{ ok: false }]);
    const clock = starts({ clock: '2019-01-01T00:21' });
    expect(clock.observed).toMatchObject([{ ok: false }]);
    expect(JSON.stringify(clock.show)).toContain('Your clock is behind');
  });

  it('lets in only people it has seen before, without the network', () => {
    const world = worldWith({ socket: '12-B' });
    expect(signIn(world, on(world), 'priya')).toMatchObject({ ok: true, saved: true });
    expect(signIn(world, on(world), 'dana').why).toBe('no domain');
  });
});

describe('a cable in a dead socket', () => {
  const world = worldWith({ socket: '12-B' });

  it('cuts off every command in its own words', () => {
    expect(say(world, 'ipconfig').text).toContain('Media disconnected');
    expect(say(world, 'ipconfig').text).not.toContain('IPv4');
    expect(say(world, 'ipconfig /all').text).toContain('Media disconnected');
    expect(say(world, 'Get-NetAdapter').text).toContain('Disconnected');
    expect(say(world, 'gip').text).toContain('Disconnected');
    expect(say(world, 'ping 10.20.0.11').text).toContain('General failure');
    expect(say(world, 'ping dc01.centre.test').text).toContain('could not find host');
    expect(say(world, 'tnc 10.20.4.32 -Port 443').text).toMatch(/TcpTestSucceeded\s+: False/);
    expect(say(world, 'w32tm /resync').text).toContain('no time data was available');
    const repair = say(world, 'Test-ComputerSecureChannel -Repair -Credential CENTRE\\support');
    expect(repair.text).toContain('could not be contacted');
    expect(repair.change).toBeUndefined();
  });

  it('stops every site', () => {
    expect(site(world)).toMatchObject({ ok: false, error: 'offline' });
    expect(site(world, 'any-other-site')).toMatchObject({ ok: false, error: 'offline' });
  });
});

describe('the clock', () => {
  const lost = { clock: '2019-01-01T00:21', battery: 'flat' as const };

  it('stops every secure site when it’s far behind, and none when it’s right', () => {
    const world = worldWith(lost);
    expect(site(world)).toMatchObject({ ok: false, error: 'clock' });
    expect(site(world, 'any-other-site')).toMatchObject({ ok: false, error: 'clock' });
    expect(site(ticket.healthy, 'any-other-site')).toMatchObject({ ok: true });
  });

  it('comes back right after a power cut only if something corrects it, or the battery is good', () => {
    const { now } = ticket.healthy;
    const off = { startup: { W32Time: 'Disabled' as const } };
    const restarted = (change: Partial<Machine>) => {
      const world = worldWith(change);
      return clockAfterPowerCut(world, on(world));
    };
    expect(restarted({ battery: 'flat' })).toBe(now);
    expect(restarted(off)).toBe(now);
    expect(restarted({ battery: 'flat', startup: { W32Time: 'Manual' } })).toBe(now);
    expect(restarted({ battery: 'flat', ...off })).toBe('2019-01-01T00:00');
    expect(restarted({ battery: 'flat', trustLost: true })).toBe('2019-01-01T00:00');
  });

  it('is corrected by the time service, however far out it is, once that’s running', () => {
    const world = worldWith({ ...lost, services: { W32Time: 'Stopped' } });
    expect(say(world, 'w32tm /resync').text).toContain('has not been started');
    say(world, 'Start-Service W32Time').change?.(world);
    say(world, 'w32tm /resync').change?.(world);
    expect(say(world, 'Get-Date').observed).toMatchObject([{ right: true }]);
  });
});
