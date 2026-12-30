import { describe, expect, it } from 'vitest';
import { act, begin, type Do, type Lab } from '../../net/lab';
import { stepsOf } from './packet';

const watch = (lab: Lab, ...actions: Do[]) => stepsOf(actions.reduce(act, lab).sent.all);
const ping = (to: string): Do => ({ do: 'type', on: 'teach', line: `ping ${to}`, prompt: '' });
const head = (step: ReturnType<typeof stepsOf>[number] | undefined, name: string) =>
  step?.head.find((each) => each.name === name)?.value;

describe('what a packet does, step by step', () => {
  it('goes there and back, one step for each router', () => {
    const steps = watch(begin(), ping('10.20.4.32'));
    expect(steps.map(({ title }) => title)).toEqual([
      'RM12-TEACH to rt01',
      'rt01 to fw01',
      'fw01 to LMS01',
      'LMS01 to fw01',
      'fw01 to rt01',
      'rt01 to RM12-TEACH',
    ]);
    expect(steps.map(({ reply }) => !!reply)).toEqual([false, false, false, true, true, true]);
  });

  it('changes the MAC addresses at each router, and never the IP addresses', () => {
    const there = watch(begin(), ping('10.20.4.32')).slice(0, 3);
    expect(new Set(there.map((step) => head(step, 'MAC'))).size).toBe(3);
    expect(new Set(there.map((step) => head(step, 'IP')))).toEqual(
      new Set(['10.20.12.5 → 10.20.4.32']),
    );
    expect(there.map((step) => head(step, 'TTL'))).toEqual(['128', '127', '126']);
    expect(there.map((step) => head(step, 'VLAN tag'))).toEqual([
      '12, on the trunk',
      'none',
      'none',
    ]);
  });

  it('goes straight to a neighbour', () => {
    const steps = watch(begin(), ping('10.20.12.20'));
    expect(steps.map(({ title }) => title)).toEqual([
      'RM12-TEACH to RM12-01',
      'RM12-01 to RM12-TEACH',
    ]);
    expect(steps[0]?.says).toContain('is in its own network');
  });

  it('shows the question that nobody answers', () => {
    const steps = watch(begin(), ping('10.20.12.77'));
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ stop: true, title: 'RM12-TEACH asks: who has 10.20.12.77?' });
    expect(steps[0]?.paths.length).toBeGreaterThan(1); // everyone hears it
  });

  it('goes around in a loop until the TTL is gone', () => {
    const type = (line: string): Do => ({ do: 'type', on: 'rt01', line, prompt: '' });
    const steps = watch(
      begin(),
      ...['enable', 'conf t', 'ip route 10.20.50.0 255.255.255.0 10.20.255.2'].map(type),
      { do: 'add route', to: '10.20.50.0', length: 24, via: '10.20.255.1' },
      ping('10.20.50.7'),
    );
    expect(steps).toHaveLength(6);
    expect(steps.at(-1)).toMatchObject({ stop: true, title: 'It goes around in a circle' });
    expect(head(steps.at(-1), 'TTL')).toBe('0');
  });

  const on = (id: 'teach' | 'dana', line: string): Do => ({ do: 'type', on: id, line, prompt: '' });
  const titles = (steps: ReturnType<typeof stepsOf>) => steps.map(({ title }) => title);

  it('follows a trace one hop further each time', () => {
    const steps = watch(begin(), on('teach', 'tracert 10.20.4.32'));
    expect(titles(steps)).toEqual([
      ...['RM12-TEACH to rt01', 'rt01 to RM12-TEACH'],
      ...['RM12-TEACH to rt01', 'rt01 to fw01', 'fw01 to rt01', 'rt01 to RM12-TEACH'],
      ...['RM12-TEACH to rt01', 'rt01 to fw01', 'fw01 to LMS01'],
      ...['LMS01 to fw01', 'fw01 to rt01', 'rt01 to RM12-TEACH'],
    ]);
    expect(head(steps[0], 'TTL')).toBe('1');
    expect(head(steps[1], 'Inside')).toBe('ICMP: Time Exceeded (TTL expired in transit)');
    expect(steps[3]?.says).toContain('fw01 throws it away');
    expect(head(steps[8], 'TTL')).toBe('1');
    expect(head(steps[9], 'Inside')).toBe('ICMP echo reply');
  });

  it('asks the server directly with an address, and everyone without one', () => {
    const lab = begin();
    expect(titles(watch(lab, on('dana', 'ipconfig /renew')))).toEqual([
      ...['LT-DANA to rt01', 'rt01 to fw01', 'fw01 to DNS01'],
      ...['DNS01 to fw01', 'fw01 to rt01', 'rt01 to LT-DANA'],
    ]);
    const steps = watch(lab, on('dana', 'ipconfig /release'), on('dana', 'ipconfig /renew'));
    expect(titles(steps)).toEqual([
      'LT-DANA asks everyone for an address',
      ...['rt01 to fw01', 'fw01 to DNS01', 'DNS01 to fw01', 'fw01 to rt01', 'rt01 to LT-DANA'],
    ]);
    expect(head(steps[0], 'MAC')).toContain('→ FF-FF-FF-FF-FF-FF');
    expect(head(steps[0], 'VLAN tag')).toBe('8, on the trunk');
    expect(head(steps.at(-1), 'Inside')).toBe('DHCP: you can have 10.20.8.50');
  });

  it('asks everyone to keep an address, when the server can’t be reached directly', () => {
    const options = (gateway: string): Do => ({
      do: 'options',
      scope: 'Staff',
      gateway,
      dns: '10.20.0.10',
    });
    const again = ['ipconfig /release', 'ipconfig /renew'].map((line) => on('dana', line));
    const lab = [options('10.20.8.9'), ...again, options('10.20.8.1')].reduce(act, begin());
    const steps = watch(lab, on('dana', 'ipconfig /renew'));
    expect(titles(steps).slice(0, 2)).toEqual([
      'LT-DANA asks: who has 10.20.8.9?',
      'LT-DANA asks everyone for an address',
    ]);
    expect(head(steps[1], 'IP')).toBe('10.20.8.50 → 255.255.255.255');
    expect(head(steps[1], 'Inside')).toBe('DHCP: can I keep 10.20.8.50?');
    expect(steps.at(-1)?.says).toContain('there’s no offer first');
  });

  it('shows how far a question for an address gets when nobody answers', () => {
    const sw = (line: string): Do => ({ do: 'type', on: 'sw01', line, prompt: '' });
    const moved = ['enable', 'conf t', 'vlan 99', 'int gi1/0/13', 'switchport access vlan 99'];
    const lab = [on('dana', 'ipconfig /release'), ...moved.map(sw)].reduce(act, begin());
    const steps = watch(lab, on('dana', 'ipconfig /renew'));
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ stop: true, at: 'dana' });
    expect(steps[0]?.paths[0]?.at(-1)?.to).toEqual({ device: 'sw01', port: '13' });
  });

  it('shows a server that has nothing to give', () => {
    const lab = [
      on('dana', 'ipconfig /release'),
      { do: 'range', scope: 'Staff', first: '10.20.8.1', last: '10.20.8.1' } as const,
    ].reduce<Lab>(act, begin());
    const steps = watch(lab, on('dana', 'ipconfig /renew'));
    expect(steps.at(-1)).toMatchObject({ stop: true, title: 'DNS01 doesn’t answer' });
  });

  it('brings back what a router says about it', () => {
    const steps = watch(begin(), ping('10.20.50.7'));
    expect(titles(steps)).toEqual(['RM12-TEACH to rt01', 'It stops at rt01', 'rt01 to RM12-TEACH']);
    expect(steps[1]?.where).toEqual({ device: 'rt01', port: '0' });
    expect(head(steps[2], 'Inside')).toBe('ICMP: Destination host unreachable');
  });

  it('says where it stops, and not why', () => {
    const steps = watch(begin(), { do: 'rule', at: 0, on: false }, ping('10.20.4.32'));
    expect(steps.at(-1)).toMatchObject({ stop: true, title: 'It stops at fw01', at: 'fw01' });
    expect(steps.at(-1)?.says).not.toMatch(/rule|block/i);
    expect(head(steps.at(-1), 'TTL')).toBe('127');
  });
});
