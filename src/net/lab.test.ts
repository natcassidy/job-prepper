// SPOILERS: this breaks everything there is to break, and mends it.
import { describe, expect, it } from 'vitest';
import { lengthOf, mask, networkOf } from './address';
import { faults } from './faults';
import { arpTable, ask, lit, macTable, opens, routes, run, using } from './flow';
import { complete, help, prompt } from './ios';
import { act, begin, cutOff, type Do, type Lab, leftOver, pick, topics } from './lab';
import { desks, type HostId, healthy, nic, site, uplink } from './net';

type On = HostId | 'sw01' | 'rt01';
const say = (lab: Lab, on: On, line: string) => {
  const next = act(lab, { do: 'type', on, line, prompt: '' });
  const last = (next.typed[on] ?? []).findLast(({ self }) => !self);
  return { lab: next, text: last?.text ?? '', note: last?.note };
};
const all = (lab: Lab, on: On, ...lines: string[]) =>
  lines.reduce((now, line) => say(now, on, line).lab, lab);
const conf = ['enable', 'conf t'];
const screen = (lab: Lab, on: On) => (lab.typed[on] ?? []).map(({ text }) => text).join('\n');

describe('addresses', () => {
  it('works out masks and networks', () => {
    expect(mask(24)).toBe('255.255.255.0');
    expect(mask(0)).toBe('0.0.0.0');
    expect(lengthOf('255.255.0.0')).toBe(16);
    expect(lengthOf('255.0.255.0')).toBeUndefined();
    expect(networkOf('10.20.255.2', 30)).toBe('10.20.255.0');
  });
});

describe('with nothing wrong', () => {
  const net = healthy();

  it('every desk opens the site, and every table agrees', () => {
    expect(cutOff(net)).toEqual([]);
    expect(macTable(net).map(({ vlan, port }) => `${port}/${vlan}`)).toEqual([
      '3/12',
      '5/12',
      '13/8',
      '24/8',
      '24/12',
    ]);
    expect(routes(net, 'rt01')).toHaveLength(5);
    expect(leftOver(net)).toEqual([]);
  });

  it('a signal goes through the wall and the patch panel', () => {
    const wires = run(net, nic('teach')) ?? [];
    expect(wires.map(({ from, to }) => `${from.device} ${to.device}`)).toEqual([
      'teach wall',
      'wall patch',
      'patch sw01',
    ]);
    const { there } = ask(net, 'teach', '10.20.4.32', 'HTTPS');
    expect(there.legs.map(({ to }) => to)).toEqual(['rt01', 'fw01', 'lms01']);
    expect(there.legs[0]?.wires.at(-1)).toMatchObject({ cable: 'up', vlan: 12 });
  });

  it('pulling any piece of the way puts both lights out', () => {
    for (const end of [
      nic('teach'),
      { device: 'wall', port: '12-03' },
      { device: 'patch', port: '12-03' },
      { device: 'sw01', port: '3' },
    ] as const) {
      const { net } = act(begin(), { do: 'unplug', end });
      expect(lit(net, nic('teach')), end.device).toBe(false);
      expect(lit(net, { device: 'sw01', port: '3' }), end.device).toBe(false);
      expect(cutOff(net)).toEqual(['teach']);
    }
  });

  it('a computer gets its address back when the cable goes in again', () => {
    const out = act(begin(), { do: 'unplug', end: nic('dana') });
    expect(using(out.net, 'dana')).toBeUndefined();
    const back = act(out, { do: 'plug', cable: 'danaDesk', end: nic('dana') });
    expect(using(back.net, 'dana')?.ip).toBe('10.20.8.51');
  });
});

describe('the command line of the switch and the router', () => {
  it('takes any clear start of a word, and says when it isn’t clear', () => {
    const start = begin();
    expect(say(start, 'sw01', 'sh int status').text).toContain('Gi1/0/3   Socket 12-03');
    expect(say(start, 'sw01', 'show i').text).toBe('% Incomplete command.\n');
    const on = say(start, 'sw01', 'en').lab;
    expect(say(on, 'sw01', 'con').text).toBe('% Incomplete command.\n');
    expect(say(on, 'sw01', 'e').text).toBe('% Ambiguous command:  "e"');
  });

  it('points at the first word it can’t read', () => {
    const { text } = say(begin(), 'sw01', 'show foo');
    const [caret = ''] = text.split('\n');
    expect(caret.indexOf('^')).toBe('sw01>show '.length);
    const config = all(begin(), 'sw01', ...conf);
    expect(say(config, 'sw01', 'show vlan brief').note).toContain('do in front');
    expect(say(config, 'sw01', 'do show vlan brief').text).toContain('ROOM12');
  });

  it('keeps track of where you are', () => {
    let lab = begin();
    const at = () => prompt('sw01', lab.cli.sw01);
    expect(at()).toBe('sw01>');
    lab = all(lab, 'sw01', ...conf);
    expect(at()).toBe('sw01(config)#');
    lab = all(lab, 'sw01', 'int gi 1/0/3');
    expect(at()).toBe('sw01(config-if)#');
    lab = all(lab, 'sw01', 'end');
    expect(at()).toBe('sw01#');
    const sub = all(begin(), 'rt01', ...conf, 'int g0/0.12');
    expect(prompt('rt01', sub.cli.rt01)).toBe('rt01(config-subif)#');
  });

  it('turns a port off, writes about it, and the PC notices', () => {
    const lab = all(begin(), 'sw01', ...conf, 'int gi1/0/3', 'shut');
    expect(cutOff(lab.net)).toEqual(['teach']);
    expect(screen(lab, 'sw01')).toContain(
      '%LINK-5-CHANGED: Interface GigabitEthernet1/0/3, changed state to administratively down',
    );
    expect(say(lab, 'sw01', 'do sh int status').text).toMatch(/Gi1\/0\/3 .* disabled/);
    expect(cutOff(all(lab, 'sw01', 'no shut').net)).toEqual([]);
  });

  it('writes about a cable that somebody pulls', () => {
    const lab = act(begin(), { do: 'unplug', end: { device: 'wall', port: '12-05' } });
    expect(screen(lab, 'sw01')).toContain('Interface GigabitEthernet1/0/5, changed state to down');
    expect(screen(lab, 'rt01')).toBe('');
  });

  it('replaces the list of a trunk unless it’s told to add', () => {
    const at = all(begin(), 'sw01', ...conf, `int gi1/0/${uplink}`);
    const replaced = all(at, 'sw01', 'switchport trunk allowed vlan 12');
    expect(cutOff(replaced.net)).toEqual(['dana']);
    const added = all(replaced, 'sw01', 'switchport trunk allowed vlan add 8');
    expect(cutOff(added.net)).toEqual([]);
    expect(say(added, 'sw01', 'do show int trunk').text).toContain('Gi1/0/24    8,12');
  });

  it('writes “all” only for all of them', () => {
    const at = all(begin(), 'sw01', ...conf, `int gi1/0/${uplink}`);
    const allowed = (lab: Lab) => say(lab, 'sw01', 'do show int trunk').text;
    const line = 'switchport trunk allowed vlan';
    const run = (lab: Lab) => say(lab, 'sw01', `do show run int gi1/0/${uplink}`).text;
    const one = all(at, 'sw01', `${line} add 1`);
    expect(allowed(one)).toContain('Gi1/0/24    1,8,12');
    expect(run(one)).toContain(`${line} 1,8,12`);
    const every = all(at, 'sw01', `${line} all`, 'vlan 20', `int gi1/0/${uplink}`);
    expect(allowed(every)).toContain('Gi1/0/24    1-4094');
    expect(allowed(every)).toContain('Gi1/0/24    1,8,12,20');
    expect(run(every)).not.toContain(line);
    const some = all(every, 'sw01', `${line} remove 2-7`);
    expect(allowed(some)).toContain('Gi1/0/24    1,8-4094');
    // It's kept while the port isn't a trunk.
    const back = all(at, 'sw01', 'switchport mode access', 'switchport mode trunk');
    expect(cutOff(back.net)).toEqual([]);
    expect(run(back)).toContain(`${line} 8,12`);
    expect(say(at, 'sw01', 'switchport access vlan 5000').text).toContain('Invalid input');
  });

  it('keeps every helper address it’s given', () => {
    const at = all(begin(), 'rt01', ...conf, 'int gi0/0.12', 'ip helper-address 10.20.0.99');
    const run = (lab: Lab) => say(lab, 'rt01', 'do show run int gi0/0.12').text;
    expect(run(at)).toContain('ip helper-address 10.20.0.10\n ip helper-address 10.20.0.99');
    expect(run(all(at, 'rt01', 'no ip helper-address 10.20.0.10'))).not.toContain('0.10\n');
    expect(run(all(at, 'rt01', 'no ip helper-address'))).not.toContain('helper');
  });

  it('pings only from an interface that’s up', () => {
    const lab = all(begin(), 'rt01', ...conf, 'int gi0/0.8', 'shut', 'end');
    expect(say(lab, 'rt01', 'ping 10.20.0.10 source 10.20.8.1').text).toContain('% Invalid source');
    expect(say(lab, 'rt01', 'ping 10.20.0.10 source 10.20.12.1').text).toContain('!!!!!');
  });

  it('sorts its routes by the old classes', () => {
    const lab = all(begin(), 'rt01', ...conf, 'ip route 192.168.5.0 255.255.255.0 10.20.255.2');
    const { text } = say(lab, 'rt01', 'do show ip route');
    expect(text).toContain('10.0.0.0/8 is variably subnetted, 8 subnets, 3 masks');
    expect(text).toContain('S     192.168.5.0/24 [1/0] via 10.20.255.2');
  });

  it('shows the routes it can use, and only those', () => {
    const lab = begin();
    const { text } = say(lab, 'rt01', 'show ip route');
    expect(text).toContain('S        10.20.4.0/24 [1/0] via 10.20.255.2');
    expect(text).toContain('L        10.20.12.1/32 is directly connected, GigabitEthernet0/0.12');
    expect(text).toContain('10.0.0.0/8 is variably subnetted, 8 subnets, 3 masks');
    const out = act(lab, { do: 'unplug', end: { device: 'rt01', port: '1' } });
    expect(say(out, 'rt01', 'show ip route').text).not.toContain('10.20.4.0');
  });

  it('pings, and loses the first one while it asks who has the address', () => {
    const { net } = begin();
    net.met.rt01 = [];
    const first = say({ ...begin(), net }, 'rt01', 'ping 10.20.255.2');
    expect(first.text).toContain('.!!!!\nSuccess rate is 80 percent (4/5)');
    expect(say(first.lab, 'rt01', 'ping 10.20.255.2').text).toContain('!!!!!');
  });

  it('helps, and finishes a word', () => {
    const { net, cli } = begin();
    expect(help(net, 'sw01', cli.sw01, 'show ')).toContain('  vlan ');
    expect(help(net, 'sw01', cli.sw01, 'show v')).toBe('vlan');
    expect(help(net, 'sw01', cli.sw01, 'show vlan brief ')).toContain('<cr>');
    expect(complete(net, 'sw01', cli.sw01, 'sh')).toBe('show ');
    expect(complete(net, 'sw01', cli.sw01, 'show interfaces st')).toBe('show interfaces status ');
    expect(complete(net, 'sw01', cli.sw01, 'show i')).toBe('show interfaces ');
  });

  it('shows its neighbours only over a cable that works', () => {
    expect(say(begin(), 'sw01', 'show cdp neighbors').text).toMatch(
      /rt01 .*Gig 1\/0\/24.*Gig 0\/0/,
    );
    const out = act(begin(), { do: 'unplug', end: { device: 'rt01', port: '0' } });
    expect(say(out, 'sw01', 'show cdp neighbors').text).not.toContain('rt01');
  });

  it('keeps its settings in one place', () => {
    const { lab } = say(begin(), 'rt01', 'enable');
    const { text } = say(lab, 'rt01', 'show run');
    expect(text).toContain('interface GigabitEthernet0/0.12\n encapsulation dot1Q 12');
    expect(text).toContain('ip route 10.20.4.0 255.255.255.0 10.20.255.2');
    expect(text).toContain('interface GigabitEthernet0/2\n no ip address\n shutdown');
  });
});

describe('Windows', () => {
  it('remembers its neighbours, and shows its routes', () => {
    const lab = say(begin(), 'teach', 'ping 10.20.12.20').lab;
    expect(arpTable(lab.net, 'teach').map(({ ip }) => ip)).toContain('10.20.12.20');
    expect(say(lab, 'teach', 'arp -a').text).toContain('00-00-5e-00-53-14');
    expect(say(lab, 'teach', 'route print').text).toContain('On-link');
    expect(say(lab, 'teach', 'ping 10.20.12.1').text).toContain('TTL=255');
    expect(say(lab, 'teach', 'ping 10.20.4.32').text).toContain('TTL=126');
  });

  it('says what a real browser says', () => {
    const go = (lab: Lab, to: string) =>
      act(lab, { do: 'browse', on: 'teach', to }).pages.teach?.code;
    expect(go(begin(), site)).toBeUndefined();
    expect(go(begin(), 'https://10.20.4.32/')).toBe('NET::ERR_CERT_COMMON_NAME_INVALID');
    expect(go(begin(), '10.20.0.10')).toBe('ERR_CONNECTION_TIMED_OUT');
    expect(go(begin(), 'nope.centre.test')).toBe('DNS_PROBE_FINISHED_NO_INTERNET');
    const typed = { ip: '10.20.12.5', length: 24, gateway: '', dns: '10.20.0.10' };
    const stuck = act(begin(), { do: 'settings', on: 'teach', typed });
    expect(go(stuck, '10.20.4.32')).toBe('ERR_ADDRESS_UNREACHABLE');
    expect(go(act(begin(), { do: 'unplug', end: nic('teach') }), site)).toBe(
      'ERR_INTERNET_DISCONNECTED',
    );
  });

  it('keeps what went over the cables, so it can be watched', () => {
    const { sent } = act(begin(), { do: 'browse', on: 'teach', to: site });
    expect(sent.from).toBe('RM12-TEACH');
    expect(sent.all.map((each) => 'service' in each && each.service)).toEqual(['DNS', 'HTTPS']);
    const quiet = say(begin(), 'teach', 'ping 10.20.12.77').lab;
    const [first] = quiet.sent.all;
    expect(first && 'asked' in first && first.asked.there.asked?.length).toBeGreaterThan(0);
  });

  it('gives its address back, and gets one again', () => {
    const { lab, text } = say(begin(), 'teach', 'ipconfig /release');
    expect(text).toContain('Default Gateway . . . . . . . . . :');
    expect(text).not.toMatch(/IPv4|Media/);
    expect(cutOff(lab.net)).toEqual(['teach']);
    expect(lab.net.leases.some(({ name }) => name === 'RM12-TEACH')).toBe(false);
    expect(say(lab, 'teach', 'ping 10.20.12.1').text).toContain('General failure');
    expect(say(lab, 'teach', 'ipconfig /release').text).toContain('not yet been associated');
    const back = say(lab, 'teach', 'ipconfig /renew');
    expect(back.text).toContain('IPv4 Address');
    expect(back.note).toBeUndefined();
    expect(cutOff(back.lab.net)).toEqual([]);
  });

  it('refuses an address that something else has', () => {
    const typed = { ip: '10.20.12.20', length: 24, gateway: '10.20.12.1', dns: '10.20.0.10' };
    expect(act(begin(), { do: 'settings', on: 'teach', typed }).said).toContain(
      'has 10.20.12.20 already',
    );
  });
});

describe('everything that can break', () => {
  it('has its own id, and there’s some of each kind', () => {
    expect(new Set(faults.map(({ id }) => id)).size).toBe(faults.length);
    for (const { id } of topics)
      expect(faults.filter(({ topic }) => topic === id).length).toBeGreaterThan(2);
  });

  it.each(faults.map((fault) => [fault.id, fault] as const))('%s', (_, fault) => {
    const start = begin(fault);
    expect(cutOff(start.net), 'somebody can’t open the site').not.toHaveLength(0);

    for (const { on, type, shows } of fault.seen) {
      if (!on || !type) continue;
      expect(shows, type).toBeTruthy();
      expect(say(start, on, type).text, `${type} on ${on}`).toContain(shows);
    }

    const steps = fault.mend.map(
      (step): Do => (step.do === 'type' ? { ...step, prompt: '' } : step),
    );
    const end = steps.reduce((now, step) => {
      const next = act(now, step);
      expect(next.said, JSON.stringify(step)).toBeUndefined();
      if (step.do === 'type' && step.on in now.cli) {
        const last = (next.typed[step.on] ?? []).findLast(({ self }) => !self);
        expect(last?.text ?? '', step.line).not.toMatch(/^%? ?(Ambig|Incom|Inval)|marker/);
      }
      return next;
    }, start);
    expect(end.fixed, 'mended').toBe(true);
    expect(desks.every((desk) => opens(end.net, desk, site))).toBe(true);
    expect(leftOver(end.net)).toEqual([]);
  });

  it('comes in an order that doesn’t repeat', () => {
    const been: string[] = [];
    for (const _ of faults) been.push(pick(undefined, been)?.id ?? '');
    expect(new Set(been).size).toBe(faults.length);
    for (let i = 0; i < 20; i++) expect(pick(undefined, been)?.id).not.toBe(been.at(-1));
    expect(pick('dns', [])?.topic).toBe('dns');
  });
});
