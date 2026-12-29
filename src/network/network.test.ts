// SPOILERS: this plays every call.
import { describe, expect, it } from 'vitest';
import { lengthOf, mask, networkOf } from './address';
import { calls, lookAround } from './calls';
import { type Fault, faults } from './faults';
import { arpTable, ask, macTable, opens, routes, unused } from './flow';
import { desks, type HostId, healthy, site } from './net';
import { act, begin, type Do, draw, elsewhere, first, leftOver, marks, type Play } from './play';
import { type } from './windows';

const say = (play: Play, on: HostId, line: string) => {
  const next = act(play, { do: 'type', on, line });
  return { play: next, text: next.typed[on]?.at(-1)?.text ?? '' };
};
const run = (play: Play, ...steps: Do[]) => steps.reduce(act, play);
const browse: Do = { do: 'browse', on: 'teach' };
const renew: Do = { do: 'type', on: 'teach', line: 'ipconfig /renew' };

describe('addresses', () => {
  it('works out masks and networks', () => {
    expect(mask(24)).toBe('255.255.255.0');
    expect(mask(30)).toBe('255.255.255.252');
    expect(mask(0)).toBe('0.0.0.0');
    expect(lengthOf('255.255.0.0')).toBe(16);
    expect(lengthOf('255.0.255.0')).toBeUndefined();
    expect(networkOf('10.20.255.2', 30)).toBe('10.20.255.0');
  });
});

describe('with nothing wrong', () => {
  it('everyone can open the site, and every table agrees', () => {
    const net = healthy();
    for (const desk of desks) expect(opens(net, desk, site), desk).toBe(true);
    expect(macTable(net).map(({ vlan, port }) => `${port}/${vlan}`)).toEqual([
      '3/12',
      '4/12',
      '6/8',
      '8/8',
      '8/12',
    ]);
    expect(routes(net, 'rt01').map(({ to }) => to)).toEqual([
      '10.20.255.0',
      '10.20.8.0',
      '10.20.12.0',
      '10.20.0.0',
      '10.20.4.0',
    ]);
  });

  it('the firewall stops what has no rule, and writes it down', () => {
    const { play, text } = say(begin(lookAround), 'teach', 'tnc 10.20.4.32 -Port 3389');
    expect(text).toContain('TcpTestSucceeded       : False');
    expect(play.net.blocked[0]).toEqual({
      from: '10.20.12.5',
      to: '10.20.4.32',
      service: 'TCP 3389',
      rule: 'Everything else',
    });
  });

  it('prints what Windows prints', () => {
    const net = healthy();
    expect(type(net, 'teach', 'ping lms.centre.test').text).toContain(
      'Reply from 10.20.4.32: bytes=32 time=1ms TTL=126',
    );
    expect(type(net, 'teach', 'ping 10.20.12.20').text).toContain('time<1ms TTL=128');
    expect(type(net, 'teach', 'tracert 10.20.4.32').text).toMatchInlineSnapshot(`
      "
      Tracing route to 10.20.4.32 over a maximum of 30 hops

        1    <1 ms    <1 ms    <1 ms  10.20.12.1
        2     1 ms     1 ms     1 ms  10.20.255.2
        3     1 ms     1 ms     1 ms  10.20.4.32

      Trace complete."
    `);
    expect(type(net, 'teach', 'arp -a').text).toMatchInlineSnapshot(`
      "
      Interface: 10.20.12.5 --- 0x6
        Internet Address      Physical Address      Type
        10.20.12.1            00-00-5e-00-53-f1     dynamic
        10.20.12.20           00-00-5e-00-53-14     dynamic
        10.20.12.255          ff-ff-ff-ff-ff-ff     static
        224.0.0.22            01-00-5e-00-00-16     static"
    `);
    expect(type(net, 'teach', 'route print').text).toMatchInlineSnapshot(`
      "===========================================================================
      Interface List
        6...00 00 5e 00 53 05 ......Gigabit Ethernet Adapter
        1...........................Software Loopback Interface 1
      ===========================================================================

      IPv4 Route Table
      ===========================================================================
      Active Routes:
      Network Destination        Netmask          Gateway       Interface  Metric
                0.0.0.0          0.0.0.0       10.20.12.1       10.20.12.5     25
             10.20.12.0    255.255.255.0         On-link        10.20.12.5    281
             10.20.12.5  255.255.255.255         On-link        10.20.12.5    281
           10.20.12.255  255.255.255.255         On-link        10.20.12.5    281
              127.0.0.0        255.0.0.0         On-link         127.0.0.1    331
              127.0.0.1  255.255.255.255         On-link         127.0.0.1    331
        127.255.255.255  255.255.255.255         On-link         127.0.0.1    331
              224.0.0.0        240.0.0.0         On-link         127.0.0.1    331
              224.0.0.0        240.0.0.0         On-link        10.20.12.5    281
        255.255.255.255  255.255.255.255         On-link         127.0.0.1    331
        255.255.255.255  255.255.255.255         On-link        10.20.12.5    281
      ===========================================================================
      Persistent Routes:
        None"
    `);
    expect(type(net, 'teach', 'ipconfig').text).toMatchInlineSnapshot(`
      "
      Windows IP Configuration


      Ethernet adapter Ethernet:

         Connection-specific DNS Suffix  . : centre.test
         IPv4 Address. . . . . . . . . . . : 10.20.12.5
         Subnet Mask . . . . . . . . . . . : 255.255.255.0
         Default Gateway . . . . . . . . . : 10.20.12.1"
    `);
    expect(type(net, 'teach', 'pathping 10.20.4.32').note).toContain('is a real command');
    expect(type(net, 'teach', 'pong').text).toContain('is not recognized');
  });

  it('says so when it can’t do what was typed, and never guesses', () => {
    const { net } = begin(lookAround);
    for (const line of [
      'ping -n 2 10.20.4.32',
      'tracert -h 5 10.20.4.32',
      'nslookup -type=mx lms',
    ]) {
      const { text, note } = type(net, 'teach', line);
      expect(text, line).toBe('');
      expect(note, line).toContain('This one');
    }
    expect(type(net, 'teach', 'tracert -d 10.20.4.32').text).toContain('Trace complete.');
    expect(type(net, 'teach', 'nslookup example.com').note).toContain('isn’t connected');
    expect(type(net, 'teach', 'nslookup lsm.centre.test').text).toContain('Non-existent domain');
  });

  it('puts an address that Windows made up after 127 in its route table', () => {
    const { text } = type(begin('call-4').net, 'teach', 'route print');
    expect(text).toContain('169.254.0.0');
    expect(text.indexOf('169.254.0.0')).toBeGreaterThan(text.indexOf('127.255.255.255'));
  });

  it('a switch remembers nothing from a port that’s dark', () => {
    const play = run(begin(lookAround), { do: 'unplug', end: { device: 'teach', port: '1' } });
    expect(macTable(play.net).some(({ port }) => port === '3')).toBe(false);
    expect(arpTable(play.net, 'rt01').some(({ ip }) => ip === '10.20.12.5')).toBe(false);
  });

  it('two routers that send something back and forth give up on it', () => {
    const play = run(
      begin(lookAround),
      { do: 'add route', on: 'rt01', to: '10.99.0.0', length: 24, via: '10.20.255.2' },
      { do: 'add route', on: 'fw01', to: '10.99.0.0', length: 24, via: '10.20.255.1' },
    );
    expect(ask(play.net, 'teach', '10.99.0.7', 'Ping').there.end.is).toBe('loop');
    expect(say(play, 'teach', 'ping 10.99.0.7').text).toContain('TTL expired in transit.');
  });

  it('a new socket on another VLAN means a new address, once it asks', () => {
    let play = run(begin(lookAround), { do: 'port', port: '3', set: { vlan: 8 } });
    expect(say(play, 'teach', 'ping 10.20.12.1').text).toContain('Destination host unreachable');
    play = act(play, renew);
    expect(play.net.hosts.teach.lease?.ip).toBe('10.20.8.50');
  });

  it('says no to changes that a device would refuse', () => {
    const start = begin(lookAround);
    const refused = (action: Do) => act(start, action).says;
    expect(
      refused({ do: 'add route', on: 'rt01', to: '10.20.4.5', length: 24, via: '10.20.255.2' }),
    ).toMatchObject({ ok: false, text: expect.stringContaining('starts at 10.20.4.0') });
    expect(
      refused({ do: 'add route', on: 'rt01', to: '10.9.0.0', length: 24, via: '10.20.0.1' }),
    ).toMatchObject({ ok: false });
    expect(
      refused({
        do: 'settings',
        on: 'teach',
        typed: { ip: '10.20.12.20', length: 24, gateway: '10.20.12.1', dns: '' },
      }),
    ).toMatchObject({ ok: false, text: expect.stringContaining('has 10.20.12.20 already') });
    expect(
      refused({ do: 'range', scope: 'Room 12', first: '10.20.12.1', last: '10.20.12.90' }),
    ).toMatchObject({ ok: false });
    expect(
      refused({ do: 'range', scope: 'Room 12', first: '10.20.12.20', last: '10.20.12.255' }),
    ).toMatchObject({ ok: false, text: expect.stringContaining('kept for the network itself') });
    for (const length of [33, Number.NaN]) {
      expect(
        refused({ do: 'add route', on: 'rt01', to: '10.9.0.0', length, via: '10.20.255.2' }),
      ).toMatchObject({ ok: false, text: expect.stringContaining('from 0 to 32') });
    }
  });

  it('a computer turns down an address that another one is using', () => {
    const play = act(begin('call-4'), { do: 'remove lease', ip: '10.20.12.20' });
    const after = act(play, renew);
    expect(after.net.hosts.teach.lease).toBeUndefined();
    expect(after.net.leases.find(({ ip }) => ip === '10.20.12.20')?.name).toBe('BAD_ADDRESS');
    expect(say(after, 'dana', 'nslookup BAD_ADDRESS').text).toContain('Non-existent domain');
  });

  it('says that a computer hasn’t asked for its address yet', () => {
    const play = act(begin('call-6'), { do: 'port', port: '5', set: { vlan: 12 } });
    expect(play.says?.text).toContain('RM12-TEACH still has the address it made up');
    const other = act(begin('call-7'), { do: 'rule', at: 0, on: false });
    expect(other.says?.text).not.toContain('made up');
  });
});

/** Every sound way to put each one right. */
const solutions: Record<string, Do[][]> = {
  'call-1': [
    [{ do: 'plug', cable: 'teach', end: { device: 'sw01', port: '3' } }],
    [
      { do: 'port', port: '1', set: { on: true } },
      { do: 'port', port: '1', set: { vlan: 12 } },
      { do: 'plug', cable: 'teach', end: { device: 'sw01', port: '1' } },
    ],
  ],
  'call-2': [
    [{ do: 'settings', on: 'teach', typed: null }],
    [
      {
        do: 'settings',
        on: 'teach',
        typed: { ip: '10.20.12.5', length: 24, gateway: '10.20.12.1', dns: '10.20.0.10' },
      },
    ],
  ],
  'call-3': [[{ do: 'port', port: '8', set: { trunk: [8, 12] } }]],
  'call-4': [
    [{ do: 'range', scope: 'Room 12', first: '10.20.12.20', last: '10.20.12.60' }, renew],
    [{ do: 'remove lease', ip: '10.20.12.30' }, renew],
  ],
  'call-5': [
    [{ do: 'add route', on: 'fw01', to: '10.20.12.0', length: 24, via: '10.20.255.1' }],
    [{ do: 'add route', on: 'fw01', to: '10.20.0.0', length: 16, via: '10.20.255.1' }],
  ],
  'call-6': [
    [{ do: 'port', port: '5', set: { vlan: 12 } }, renew],
    [
      { do: 'port', port: '5', set: { vlan: 12 } },
      { do: 'unplug', end: { device: 'teach', port: '1' } },
      { do: 'plug', cable: 'teach', end: { device: 'teach', port: '1' } },
    ],
  ],
  'call-7': [
    [{ do: 'rule', at: 0, on: false }],
    [
      { do: 'move rule', at: 0, by: 1 },
      { do: 'move rule', at: 1, by: 1 },
      { do: 'move rule', at: 2, by: 1 },
      { do: 'move rule', at: 3, by: 1 },
    ],
  ],
};

/** Every place each fault can happen. */
const places = Object.entries(faults).flatMap(([kind, list]) =>
  list.map((fault, i) => ({ name: `${kind}, place ${i + 1}`, kind, fault })),
);

describe('the calls', () => {
  it('there’s a fault for each, and the first place is the one on the list', () => {
    expect(Object.keys(faults)).toEqual(calls.map(({ id }) => id));
    for (const { id, title, who } of calls) {
      expect(faults[id]?.[0], id).toMatchObject({ title, who });
      expect(faults[id]?.length, id).toBeGreaterThan(1);
    }
  });

  it.each(calls.slice(0, 7).map(({ id }) => [id] as const))('%s has other ways out', (id) => {
    const start = begin(id);
    expect(run(start, browse).pages.teach?.ok, 'it’s broken').toBe(false);
    expect(opens(start.net, 'dana', site), 'the staff room works').toBe(true);
    for (const steps of solutions[id] ?? []) {
      const fixed = steps.reduce((play, step) => {
        const next = act(play, step);
        expect(next.says?.ok, next.says?.text).not.toBe(false);
        return next;
      }, start);
      expect(fixed.closed, 'only once the site has been opened').toBeUndefined();
      expect(run(fixed, browse).closed, JSON.stringify(steps)).toBe(true);
    }
  });

  it('the first seven show themselves where the explanation says it does', () => {
    const at = (id: string) => begin(id);
    expect(say(at('call-1'), 'teach', 'ipconfig').text).toContain('Media disconnected');

    expect(say(at('call-2'), 'teach', 'ping 10.20.12.20').text).toContain('Received = 4');
    expect(say(at('call-2'), 'teach', 'ping 10.20.4.32').text).toContain(
      'Reply from 10.20.12.5: Destination host unreachable.',
    );

    expect(say(at('call-3'), 'teach', 'ping 10.20.12.20').text).toContain('time<1ms');
    expect(say(at('call-3'), 'teach', 'ping 10.20.12.1').text).toContain('host unreachable');
    expect(macTable(at('call-3').net).filter(({ port }) => port === '8')).toHaveLength(1);

    for (const id of ['call-4', 'call-6']) {
      expect(say(at(id), 'teach', 'ipconfig').text).toContain('169.254.83.107');
      expect(say(at(id), 'teach', 'ipconfig /renew').text).toContain('unable to contact');
      expect(say(at(id), 'student', 'ipconfig').text).toContain('10.20.12.20');
    }

    expect(say(at('call-5'), 'teach', 'ping 10.20.12.1').text).toContain('Received = 4');
    expect(say(at('call-5'), 'teach', 'tracert 10.20.4.32').text).toMatchInlineSnapshot(`
      "
      Tracing route to 10.20.4.32 over a maximum of 30 hops

        1    <1 ms    <1 ms    <1 ms  10.20.12.1
        2     *        *        *     Request timed out.
        3     *        *        *     Request timed out.
        4     *        *        *     Request timed out.
      ^C"
    `);
    const [pinged] =
      act(at('call-5'), { do: 'ping', on: 'rt01', to: '10.20.4.32' }).pings.rt01 ?? [];
    expect(pinged?.says).toBe('Answered, sent from 10.20.255.1');

    expect(say(at('call-7'), 'teach', 'ping 10.20.4.32').text).toContain('TTL=126');
    expect(say(at('call-7'), 'teach', 'tnc 10.20.4.32 -Port 443').text).toContain(
      'TcpTestSucceeded       : False',
    );
    expect(say(at('call-7'), 'dana', 'tnc 10.20.4.32 -Port 443').text).toContain(
      'TcpTestSucceeded : True',
    );
    expect(at('call-7').net.blocked[0]?.rule).toBe('Exam week');
  });

  it('isn’t over while someone else is cut off', () => {
    const fixed = run(
      begin('call-1'),
      { do: 'plug', cable: 'teach', end: { device: 'sw01', port: '3' } },
      { do: 'port', port: '6', set: { on: false } },
      browse,
    );
    expect(fixed.closed).toBeUndefined();
    expect(fixed.still).toContain('LT-DANA');
  });

  it('mentions what somebody would trip over later', () => {
    expect(leftOver(healthy())).toEqual([]);
    const typed = { ip: '10.20.12.50', length: 24, gateway: '10.20.12.1', dns: '10.20.0.10' };
    const fixed = run(begin('call-4'), { do: 'settings', on: 'teach', typed }, browse);
    expect(fixed.closed).toBe(true);
    expect(leftOver(fixed.net)).toHaveLength(1);
  });
});

describe('the end of a call', () => {
  it('comes on any computer that couldn’t open the site, and no other', () => {
    const fixed = act(begin('call-3'), { do: 'port', port: '8', set: { trunk: [8, 12] } });
    expect(act(fixed, { do: 'browse', on: 'dana' }).closed).toBeUndefined();
    expect(act(fixed, { do: 'browse', on: 'student' }).closed).toBe(true);
  });

  it('says when a computer ended up in the wrong network', () => {
    const play = run(begin('call-6'), { do: 'port', port: '5', set: { vlan: 8 } }, renew, browse);
    expect(play.closed).toBe(true);
    expect(leftOver(play.net)[0]).toContain('another network, Staff');
    expect(leftOver(begin(lookAround).net)).toEqual([]);
  });
});

describe('what a change says', () => {
  it('names each setting that’s different', () => {
    const typed = { ip: '10.20.12.20', length: 24, gateway: '10.20.12.1', dns: '10.20.0.10' };
    const play = act(begin('call-12'), { do: 'settings', on: 'student', typed });
    expect(play.says?.text).toMatch(/^RM12-01: mask 255\.255\.0\.0 to 255\.255\.255\.0, typed in/);
  });

  it('keeps a route that can’t be used yet in sight', () => {
    const added = act(begin('call-11'), {
      do: 'add route',
      on: 'fw01',
      to: '10.99.0.0',
      length: 24,
      via: '10.20.255.1',
    });
    expect(unused(added.net, 'fw01')).toEqual([]);
    const out = act(added, { do: 'unplug', end: { device: 'fw01', port: '1' } });
    expect(unused(out.net, 'fw01')).toContainEqual({
      to: '10.99.0.0',
      length: 24,
      via: '10.20.255.1',
    });
  });

  it('says why the site opening isn’t enough, on a computer where it always did', () => {
    let play = act(begin('call-8'), { do: 'browse', on: 'dana' });
    expect(play.still).toBeUndefined();
    play = act(play, { do: 'port', port: '4', set: { on: true } });
    play = act(play, { do: 'browse', on: 'dana' });
    expect(play.closed).toBeUndefined();
    expect(play.still).toContain('open it on a computer where it didn’t');
  });
});

describe('the plan', () => {
  it('shows how far things got, from where the last test was made', () => {
    const play = say(begin('call-5'), 'teach', 'ping 10.20.12.1').play;
    expect(marks(play)).toEqual({
      from: 'teach',
      marks: { teach: 'here', sw01: 'passed', rt01: 'answered' },
      partly: {},
      live: [
        ['teach', 'sw01'],
        ['sw01', 'rt01'],
      ],
    });
    const more = say(play, 'teach', 'ping 10.20.4.32').play;
    expect(marks(more).marks.lms01).toBe('silent');
    expect(marks(say(more, 'dana', 'hostname').play).from).toBe('teach');
    expect(marks(act(more, { do: 'port', port: '1', set: { on: true } })).marks).toEqual({});
  });

  it('doesn’t blame the far end when nothing left the computer', () => {
    for (const line of ['ping 10.20.12.1', 'tracert 10.20.4.32', 'ping lms.centre.test']) {
      expect(marks(say(begin('call-1'), 'teach', line).play).marks, line).toEqual({
        teach: 'stuck',
      });
    }
    expect(marks(act(begin('call-1'), browse)).marks).toEqual({ teach: 'stuck' });
    expect(marks(act(begin('call-4'), browse)).marks).toEqual({ teach: 'stuck' });
  });

  it('tells a server that answers in part from one that’s silent', () => {
    let { play } = say(begin('call-7'), 'teach', 'ping 10.20.4.32');
    expect(marks(play).marks.lms01).toBe('answered');
    play = say(play, 'teach', 'Test-NetConnection 10.20.4.32 -Port 443').play;
    expect(marks(play).marks.lms01).toBe('partly');
    expect(marks(play).partly.lms01).toBe('Ping, not 443');
  });

  it('says what got through a firewall that stops something else', () => {
    const play = act(begin('call-14'), { do: 'browse', on: 'student' });
    expect(marks(play)).toMatchObject({
      marks: { fw01: 'passed', lms01: 'silent' },
      partly: { fw01: 'Passed on DNS' },
    });
  });

  it('keeps how the site did on each computer, until something changes', () => {
    let play = act(begin('call-1'), browse);
    play = act(play, { do: 'browse', on: 'student' });
    expect(marks(play).marks).toMatchObject({ teach: 'shut', student: 'here' });
    play = say(play, 'dana', 'ping 10.20.8.1').play;
    expect(marks(play).marks).toMatchObject({ teach: 'shut', student: 'opened', dana: 'here' });
    const port: Do = { do: 'port', port: '1', set: { on: true } };
    expect(marks(act(play, port)).marks).toEqual({});
  });
});

/**
 * Follows the last hint, which says exactly what to do. So this also checks that each last hint is
 * true, in the words a learner would act on.
 */
function follow({ fault }: (typeof places)[number], play: Play): Play {
  const [, , last] = fault.hints;
  const find = (pattern: RegExp) => pattern.exec(last)?.slice(1) ?? [];
  const desk = desks.find((each) => last.includes(play.net.hosts[each].name));
  const steps: Do[] = [];
  const [port, vlan] = find(/Put port (\d) in VLAN (\d+)/);
  if (port && vlan) steps.push({ do: 'port', port, set: { vlan: Number(vlan) } });
  const [dark] = find(/Port (\d) of sw01 is turned off/);
  if (dark) steps.push({ do: 'port', port: dark, set: { on: true } });
  const [missing] = find(/Let it carry VLAN (\d+) too/);
  if (missing) {
    const trunk = [...(play.net.ports[8]?.trunk ?? []), Number(missing)];
    steps.push({ do: 'port', port: '8', set: { trunk } });
  }
  const [to, length, via] = find(/([\d.]+), prefix length (\d+), next hop ([\d.]+)\./);
  const [router] = find(/(rt01|fw01) has/);
  if (to && length && via && (router === 'rt01' || router === 'fw01')) {
    steps.push({ do: 'add route', on: router, to, length: Number(length), via });
  }
  const [rule] = find(/rule(?: called)? ([A-Z][\w ]*?) (?:at the top|on fw01)/);
  if (rule) {
    const at = play.net.rules.findIndex(({ name }) => name === rule);
    steps.push({ do: 'rule', at, on: last.includes('Turn it on') });
  }
  if (desk && last.includes('back to automatic')) {
    steps.push({ do: 'settings', on: desk, typed: null });
  }
  const [scope] = find(/in the scope ([\w ]+)\./);
  const range = play.net.scopes.find(({ name }) => name === scope);
  if (range) {
    const longer = range.last.replace(/\d+$/, '120');
    steps.push({ do: 'range', scope: range.name, first: range.first, last: longer });
  }
  if (desk && last.includes('/renew'))
    steps.push({ do: 'type', on: desk, line: 'ipconfig /renew' });
  const [label] = find(/Cable ([\w-]+)(?: isn’t plugged|, between)/);
  const [socket, device] = find(/port (\d) of (sw01|rt01|fw01)/);
  if (label && socket && device) {
    const cable = Object.keys(play.net.cables).find((id) => play.net.cables[id]?.label === label);
    const end = { device: device as 'sw01', port: socket };
    if (cable) steps.push({ do: 'plug', cable, end });
  }
  const [wrong, right] = find(/on dns01 is ([\d.]+), and lms01 is ([\d.]+)\./);
  if (wrong && right) steps.push({ do: 'record', name: site, ip: right });
  expect(steps, last).not.toHaveLength(0);
  return steps.reduce((now, step) => {
    const next = act(now, step);
    expect(next.says?.ok, next.says?.text).not.toBe(false);
    return next;
  }, play);
}

describe('every place a fault can happen', () => {
  it.each(places.map((place) => [place.name, place] as const))('%s', (_, place) => {
    const { kind, fault } = place;
    const start = begin(kind, { kind, fault });
    expect(start.cutOff, 'somebody can’t work').not.toHaveLength(0);

    // Who it says is fine is fine, and who calls about their own computer isn't.
    const { says } = fault;
    const broken = (desk: (typeof desks)[number]) => start.cutOff.includes(desk);
    if (
      /both rooms|everywhere|anyone|here (and|or) in|and (in|for) Room 12|(or|and) in the staff/.test(
        says,
      )
    ) {
      expect(start.cutOff).toHaveLength(3);
    } else {
      expect(start.cutOff.length, says).toBeLessThan(3);
      if (/^My (new )?laptop|on my laptop|my laptop says|this laptop/i.test(says)) {
        expect(broken('dana'), says).toBe(true);
      }
      if (/(PCs in )?Room 12 (is|are) fine|opens (on the PCs )?in Room 12/.test(says)) {
        expect(broken('teach') || broken('student'), says).toBe(false);
      }
      if (/teaching PC( beside it)? is fine/.test(says)) expect(broken('teach')).toBe(false);
      if (/student PCs? (beside it )?(is|are) fine/.test(says)) {
        expect(broken('student')).toBe(false);
      }
      if (/staff room is fine|for me in the staff room/.test(says)) {
        expect(broken('dana')).toBe(false);
      }
    }

    for (const { on, type: line, shows } of fault.trail) {
      if (!on || !line) continue;
      expect(shows, line).toBeTruthy();
      expect(say(start, on, line).text, `${line} on ${on}`).toContain(shows);
    }

    const fixed = follow(place, start);
    const [who] = start.cutOff;
    expect(act(fixed, { do: 'browse', on: who as HostId }).closed).toBe(true);
    expect(
      leftOver(fixed.net).filter((each) => !each.startsWith('rt01') && !each.startsWith('fw01')),
    ).toEqual([]);
  });

  it('is somewhere else the next time', () => {
    for (const [kind, [was]] of Object.entries(faults)) {
      for (let i = 0; i < 5; i++) expect(elsewhere(kind, was)?.fault, kind).not.toBe(was);
    }
    const found = { 'call-1': {}, 'call-2': {}, 'call-3': {} };
    let last = first('call-1')?.fault;
    for (let i = 0; i < 40; i++) {
      const next = draw(found, last);
      expect(Object.keys(found)).toContain(next?.kind);
      expect(faults[next?.kind ?? '']).not.toContain(last);
      last = next?.fault;
    }
    expect(draw({})).toBeUndefined();
  });

  it('is somewhere they haven’t been, for as long as there is one', () => {
    const been: Record<string, { places: string[] }> = {
      'call-1': { places: [] },
      'call-3': { places: [] },
    };
    const titles = Object.keys(been).flatMap((kind) => faults[kind]?.slice(1) ?? []);
    let last: Fault | undefined;
    for (const _ of titles) {
      const next = draw(been, last);
      const { title = '' } = next?.fault ?? {};
      const { places } = been[next?.kind ?? ''] ?? {};
      expect(titles.map((each) => each.title)).toContain(title);
      expect(places).not.toContain(title);
      places?.push(title);
      last = next?.fault;
    }
    expect(draw(been, last)).toBeDefined();
    const [, second, third] = faults['call-1'] ?? [];
    const next = elsewhere('call-1', undefined, { 'call-1': { places: [second?.title ?? ''] } });
    expect(next?.fault).toBe(third);
  });
});
