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

  it('says where it stops, and not why', () => {
    const steps = watch(begin(), { do: 'rule', at: 0, on: false }, ping('10.20.4.32'));
    expect(steps.at(-1)).toMatchObject({ stop: true, title: 'It stops at fw01', at: 'fw01' });
    expect(steps.at(-1)?.says).not.toMatch(/rule|block/i);
    expect(head(steps.at(-1), 'TTL')).toBe('127');
  });
});
