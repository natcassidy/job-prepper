import { isAddress, isIn, lengthOf, mask, networkOf, number } from './address';
import {
  arpTable,
  ask,
  hearsFrom,
  lit,
  type Moved,
  macTable,
  remember,
  routes,
  run as runOf,
} from './flow';
import type { Interface, Net, SwitchPort } from './net';

/**
 * The command line of sw01 and rt01. Both speak Cisco IOS, the one most people learn first.
 *
 * What it prints is laid out like the real samples in
 * https://github.com/networktocode/ntc-templates/tree/master/tests/cisco_ios, and docs/facts.md says
 * where the rest comes from.
 */

export type Box = 'sw01' | 'rt01';
export type Mode = 'user' | 'exec' | 'config' | 'if' | 'vlan';
export interface Cli {
  mode: Mode;
  at?: string; // the port, interface or VLAN that's being set
}

export interface Reply {
  text: string;
  note?: string; // from us, never from the box
  cli: Cli;
}

interface Call {
  net: Net;
  box: Box;
  cli: Cli;
  args: string[];
  log: Moved[];
}

type Result = string | { text: string; note?: string } | { go: Cli; text?: string };

interface Command {
  say: string; // <if>, <ip>, <mask>, <n>, <vlans> and <text> stand for what's typed there
  in: Mode[];
  on?: Box;
  run: (call: Call) => Result;
}

const exec: Mode[] = ['user', 'exec'];
const setting: Mode[] = ['config', 'if', 'vlan'];
const left = '%SYS-5-CONFIG_I: Configured from console by console';

const long = (port: string) => `GigabitEthernet1/0/${port}`;
const dotted = (mac: string) =>
  mac
    .replaceAll('-', '')
    .toLowerCase()
    .replace(/(.{4})(.{4})(.{4})/, '$1.$2.$3');

export function prompt(box: Box, { mode, at = '' }: Cli): string {
  const inside = { user: '>', exec: '#', config: '(config)#', vlan: '(config-vlan)#', if: '' }[
    mode
  ];
  return `${box}${inside || (at.includes('.') ? '(config-subif)#' : '(config-if)#')}`;
}

/** What a port or an interface of a box is really called, or nothing when there's no such one. */
function find(net: Net, box: Box, typed: string): string | undefined {
  const [, word = '', rest = ''] = /^([a-z]+)([\d/.]+)$/i.exec(typed) ?? [];
  if (!word || !'gigabitethernet'.startsWith(word.toLowerCase())) return undefined;
  return portsOf(net, box).find((name) => name === `GigabitEthernet${rest}`);
}

/** The number of a subinterface: 12 for Gi0/0.12. */
const sub = (name: string) => Number(name.split('.')[1] ?? 0);

function portsOf(net: Net, box: Box): string[] {
  if (box === 'sw01') return Object.keys(net.ports).map(long);
  const own = net.routers.rt01.interfaces.map(({ name }) => name);
  const cards = ['0', '1', '2'].map((port) => `GigabitEthernet0/${port}`);
  const part = (name: string) => Number(name.split('/')[1]);
  return [...new Set([...cards, ...own])].sort(
    (a, b) => Math.trunc(part(a)) - Math.trunc(part(b)) || sub(a) - sub(b),
  );
}

/** Admin down, down or up, as the box itself sees it. */
function stateOf(net: Net, box: Box, name: string): 'off' | 'down' | 'up' {
  if (box === 'sw01') {
    const port = name.split('/').at(-1) ?? '';
    if (!net.ports[port]?.on) return 'off';
    return lit(net, { device: 'sw01', port }) ? 'up' : 'down';
  }
  const port = /0\/(\d)/.exec(name)?.[1] ?? '';
  const { shut, interfaces } = net.routers.rt01;
  if (shut.includes(port) || interfaces.find((each) => each.name === name)?.shut) return 'off';
  return lit(net, { device: 'rt01', port }) ? 'up' : 'down';
}

const said = { off: 'administratively down', down: 'down', up: 'up' };

/** What the box writes on its own screen when a light goes on or off. */
export function events(before: Net, after: Net, box: Box): string[] {
  return portsOf(after, box)
    .filter((name) => !name.includes('.'))
    .flatMap((name) => {
      const [was, is] = [stateOf(before, box, name), stateOf(after, box, name)];
      if (was === is) return [];
      const line = `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${name}, changed state to `;
      const link =
        is === 'off'
          ? `%LINK-5-CHANGED: Interface ${name}, changed state to administratively down`
          : `%LINK-3-UPDOWN: Interface ${name}, changed state to ${is}`;
      if (is === 'up') return [link, `${line}up`];
      if (was === 'up') return is === 'off' ? [link, `${line}down`] : [`${line}down`, link];
      return [link];
    });
}

const portAt = (net: Net, at: string | undefined): SwitchPort => {
  const port = net.ports[at?.split('/').at(-1) ?? ''];
  if (!port) throw new Error(`no port ${at}`);
  return port;
};

const interfaceAt = (net: Net, at: string | undefined): Interface | undefined =>
  net.routers.rt01.interfaces.find(({ name }) => name === at);

function vlansIn(text: string): number[] | undefined {
  const found = text.split(',').flatMap((part) => {
    const [first = '', last = first] = part.split('-');
    if (!/^\d+$/.test(first) || !/^\d+$/.test(last)) return [Number.NaN];
    const [a, b] = [Number(first), Number(last)];
    return b - a > LAST ? [Number.NaN] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
  return found.length > 0 && found.every((id) => id >= 1 && id <= LAST) ? found : undefined;
}

const LAST = 4094;
const everyVlan = Array.from({ length: LAST }, (_, i) => i + 1);

/** A list the way the switch writes it: 1,8,12 or 1-4094. */
function listed(vlans: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < vlans.length; i++) {
    const first = vlans[i] ?? 0;
    let last = first;
    while (vlans[i + 1] === last + 1) last = vlans[++i] ?? last;
    if (last - first === 1) parts.push(`${first}`, `${last}`);
    else parts.push(last === first ? `${first}` : `${first}-${last}`);
  }
  return parts.join(',') || 'none';
}

function setTrunk(change: (now: number[], typed: number[]) => number[]) {
  return ({ net, cli, args }: Call): Result => {
    const typed = vlansIn(args[0] ?? '');
    if (!typed) return 'Command rejected: Bad VLAN allowed list.';
    const port = portAt(net, cli.at);
    const list = change(port.trunk ?? port.kept ?? everyVlan, typed);
    const next = [...new Set(list)].sort((a, b) => a - b);
    if (port.trunk) {
      port.trunk = next;
      return '';
    }
    port.kept = next;
    return { text: '', note: 'It’s kept for later. This port isn’t a trunk now.' };
  };
}

const commands: Command[] = [
  { say: 'enable', in: exec, run: () => ({ go: { mode: 'exec' } }) },
  {
    say: 'exit',
    in: exec,
    run: ({ box }) => ({
      go: { mode: 'user' },
      text: `\n${box} con0 is now available\n\nPress RETURN to get started.\n`,
    }),
  },
  { say: 'disable', in: ['exec'], run: () => ({ go: { mode: 'user' } }) },
  {
    say: 'configure terminal',
    in: ['exec'],
    run: () => ({
      go: { mode: 'config' },
      text: 'Enter configuration commands, one per line.  End with CNTL/Z.',
    }),
  },
  { say: 'exit', in: ['config'], run: () => ({ go: { mode: 'exec' }, text: left }) },
  { say: 'exit', in: ['if', 'vlan'], run: () => ({ go: { mode: 'config' } }) },
  { say: 'end', in: setting, run: () => ({ go: { mode: 'exec' }, text: left }) },
  { say: 'write memory', in: ['exec'], run: () => 'Building configuration...\n[OK]' },

  { say: 'show interfaces status', in: exec, on: 'sw01', run: ({ net }) => status(net) },
  { say: 'show interfaces trunk', in: exec, on: 'sw01', run: ({ net }) => trunks(net) },
  { say: 'show vlan brief', in: exec, on: 'sw01', run: ({ net }) => vlanTable(net) },
  { say: 'show mac address-table', in: exec, on: 'sw01', run: ({ net }) => macs(net) },
  { say: 'show ip interface brief', in: exec, on: 'rt01', run: ({ net }) => brief(net) },
  { say: 'show ip route', in: exec, on: 'rt01', run: ({ net }) => routeTable(net) },
  { say: 'show ip arp', in: exec, on: 'rt01', run: ({ net }) => arps(net) },
  { say: 'show arp', in: exec, on: 'rt01', run: ({ net }) => arps(net) },
  { say: 'show interfaces <if>', in: exec, run: ({ net, box, args }) => oneOf(net, box, args[0]) },
  { say: 'show cdp neighbors', in: exec, run: ({ net, box }) => cdp(net, box) },
  { say: 'show running-config', in: ['exec'], run: ({ net, box }) => config(net, box) },
  {
    say: 'show running-config interface <if>',
    in: ['exec'],
    run: ({ net, box, args }) => sized(settingsOf(net, box, args[0] ?? '')),
  },
  { say: 'ping <ip>', in: exec, on: 'rt01', run: ping },
  { say: 'ping <ip> source <ip>', in: ['exec'], on: 'rt01', run: ping },

  {
    say: 'interface <if>',
    in: setting,
    run: ({ args }) => ({ go: { mode: 'if', at: args[0] ?? '' } }),
  },
  {
    say: 'vlan <n>',
    in: setting,
    on: 'sw01',
    run: ({ net, args }) => {
      const id = Number(args[0]);
      net.vlans[id] ??= `VLAN${String(id).padStart(4, '0')}`;
      return { go: { mode: 'vlan', at: String(id) } };
    },
  },
  {
    say: 'name <text>',
    in: ['vlan'],
    on: 'sw01',
    run: ({ net, cli, args }) => {
      net.vlans[Number(cli.at)] = args[0] ?? '';
      return '';
    },
  },
  {
    say: 'ip route <ip> <mask> <ip>',
    in: setting,
    on: 'rt01',
    run: ({ net, args: [to = '', wide = '', via = ''] }) => {
      const length = lengthOf(wide) ?? 0;
      const { routes: known, interfaces } = net.routers.rt01;
      if (networkOf(to, length) !== to) return '%Inconsistent address and mask';
      if (interfaces.some(({ ip }) => ip === via)) {
        return "%Invalid next hop address (it's this router)";
      }
      if (!known.some((each) => each.to === to && each.length === length && each.via === via)) {
        known.push({ to, length, via });
      }
      return '';
    },
  },
  { say: 'no ip route <ip> <mask>', in: setting, on: 'rt01', run: removeRoute },
  { say: 'no ip route <ip> <mask> <ip>', in: setting, on: 'rt01', run: removeRoute },

  { say: 'shutdown', in: ['if'], run: (call) => turn(call, false) },
  { say: 'no shutdown', in: ['if'], run: (call) => turn(call, true) },
  {
    say: 'description <text>',
    in: ['if'],
    on: 'sw01',
    run: ({ net, cli, args }) => {
      portAt(net, cli.at).name = args[0] ?? '';
      return '';
    },
  },
  {
    say: 'switchport access vlan <n>',
    in: ['if'],
    on: 'sw01',
    run: ({ net, cli, args }) => {
      const id = Number(args[0]);
      portAt(net, cli.at).vlan = id;
      if (net.vlans[id]) return '';
      net.vlans[id] = `VLAN${String(id).padStart(4, '0')}`;
      return `% Access VLAN does not exist. Creating vlan ${id}`;
    },
  },
  {
    say: 'switchport mode access',
    in: ['if'],
    on: 'sw01',
    run: ({ net, cli }) => {
      const port = portAt(net, cli.at);
      if (port.trunk) port.kept = port.trunk;
      delete port.trunk;
      return '';
    },
  },
  {
    say: 'switchport mode trunk',
    in: ['if'],
    on: 'sw01',
    run: ({ net, cli }) => {
      const port = portAt(net, cli.at);
      port.trunk ??= port.kept ?? everyVlan;
      delete port.kept;
      return '';
    },
  },
  {
    say: 'switchport trunk allowed vlan <vlans>',
    in: ['if'],
    on: 'sw01',
    run: setTrunk((_, typed) => typed),
  },
  {
    say: 'switchport trunk allowed vlan add <vlans>',
    in: ['if'],
    on: 'sw01',
    run: setTrunk((now, typed) => [...now, ...typed]),
  },
  {
    say: 'switchport trunk allowed vlan remove <vlans>',
    in: ['if'],
    on: 'sw01',
    run: setTrunk((now, typed) => now.filter((id) => !typed.includes(id))),
  },
  {
    say: 'switchport trunk allowed vlan all',
    in: ['if'],
    on: 'sw01',
    run: ({ net, cli }) => {
      const port = portAt(net, cli.at);
      if (port.trunk) port.trunk = everyVlan;
      delete port.kept;
      return '';
    },
  },
  {
    say: 'ip address <ip> <mask>',
    in: ['if'],
    on: 'rt01',
    run: ({ net, cli, args: [ip = '', wide = ''] }) => {
      const it = interfaceAt(net, cli.at);
      const length = lengthOf(wide) ?? 24;
      if (!it) return { text: '', note: 'This console can only change an address that’s there.' };
      const other = net.routers.rt01.interfaces.find(
        (each) => each !== it && isIn(ip, each.ip, Math.min(length, each.length)),
      );
      if (other) return `% ${networkOf(ip, length)} overlaps with ${other.name}`;
      Object.assign(it, { ip, length });
      return '';
    },
  },
  {
    say: 'ip helper-address <ip>',
    in: ['if'],
    on: 'rt01',
    run: ({ net, cli, args }) => {
      const it = interfaceAt(net, cli.at);
      const [ip = ''] = args;
      if (it) it.relay = [...(it.relay ?? []).filter((each) => each !== ip), ip];
      return '';
    },
  },
  { say: 'no ip helper-address', in: ['if'], on: 'rt01', run: noHelper },
  { say: 'no ip helper-address <ip>', in: ['if'], on: 'rt01', run: noHelper },
];

function noHelper({ net, cli, args: [ip] }: Call): Result {
  const it = interfaceAt(net, cli.at);
  const kept = ip ? (it?.relay ?? []).filter((each) => each !== ip) : [];
  if (it && kept.length > 0) it.relay = kept;
  else if (it) delete it.relay;
  return '';
}

function removeRoute({ net, args: [to, wide = '', via] }: Call): Result {
  const { rt01 } = net.routers;
  const kept = rt01.routes.filter(
    (each) => each.to !== to || mask(each.length) !== wide || (via && each.via !== via),
  );
  if (kept.length === rt01.routes.length) return '%No matching route to delete';
  rt01.routes = kept;
  return '';
}

function turn({ net, box, cli }: Call, on: boolean): Result {
  if (box === 'sw01') {
    portAt(net, cli.at).on = on;
    return '';
  }
  const it = interfaceAt(net, cli.at);
  if (it?.vlan) {
    if (on) delete it.shut;
    else it.shut = true;
    return '';
  }
  const { rt01 } = net.routers;
  const port = /0\/(\d)/.exec(cli.at ?? '')?.[1] ?? '';
  rt01.shut = [...rt01.shut.filter((each) => each !== port), ...(on ? [] : [port])];
  return '';
}

function status(net: Net): string {
  const rows = Object.entries(net.ports).map(([port, { name, on, vlan, trunk }]) => {
    const up = lit(net, { device: 'sw01', port });
    const state = up ? 'connected' : on ? 'notconnect' : 'disabled';
    const belongs = up && trunk ? 'trunk' : String(vlan);
    return `${`Gi1/0/${port}`.padEnd(10)}${name.slice(0, 18).padEnd(19)}${state.padEnd(13)}${belongs.padEnd(11)}${(up ? 'a-full' : 'auto').padStart(6)} ${(up ? 'a-1000' : 'auto').padStart(6)} 10/100/1000BaseTX`;
  });
  return [
    '',
    'Port      Name               Status       Vlan       Duplex  Speed Type',
    ...rows,
  ].join('\n');
}

function trunks(net: Net): string {
  const up = Object.entries(net.ports).filter(
    ([port, { trunk }]) => trunk && lit(net, { device: 'sw01', port }),
  );
  if (up.length === 0) return '';
  const part = (head: string, tell: (trunk: number[]) => string) => [
    '',
    `Port        ${head}`,
    ...up.map(([port, { trunk = [] }]) => `${`Gi1/0/${port}`.padEnd(12)}${tell(trunk)}`),
  ];
  const active = (trunk: number[]) => listed(trunk.filter((id) => net.vlans[id]));
  return [
    ...part(
      'Mode             Encapsulation  Status        Native vlan',
      () => 'on               802.1q         trunking      1',
    ),
    ...part('Vlans allowed on trunk', listed),
    ...part('Vlans allowed and active in management domain', active),
    ...part('Vlans in spanning tree forwarding state and not pruned', active),
  ].join('\n');
}

function vlanTable(net: Net): string {
  const members = (id: number) =>
    Object.entries(net.ports)
      .filter(([port, { trunk, vlan }]) =>
        trunk && lit(net, { device: 'sw01', port }) ? false : vlan === id,
      )
      .map(([port]) => `Gi1/0/${port}`);
  const row = (id: number, name: string, state: string, ports: string[]) => {
    const lines: string[] = [];
    for (let i = 0; i < Math.max(1, ports.length); i += 3) {
      const some = ports.slice(i, i + 3).join(', ');
      lines.push(
        i === 0
          ? `${String(id).padEnd(5)}${name.padEnd(33)}${state.padEnd(10)}${some}`
          : `${' '.repeat(48)}${some}`,
      );
    }
    return lines;
  };
  const old = ['fddi-default', 'token-ring-default', 'fddinet-default', 'trnet-default'];
  return [
    '',
    'VLAN Name                             Status    Ports',
    '---- -------------------------------- --------- -------------------------------',
    ...Object.entries(net.vlans).flatMap(([id, name]) =>
      row(Number(id), name, 'active', members(Number(id))),
    ),
    ...old.flatMap((name, i) => row(1002 + i, name, 'act/unsup', [])),
  ].join('\n');
}

function macs(net: Net): Result {
  const rows = macTable(net);
  return {
    text: [
      '          Mac Address Table',
      '-------------------------------------------',
      '',
      'Vlan    Mac Address       Type        Ports',
      '----    -----------       --------    -----',
      ...rows.map(
        ({ vlan, mac, port }) =>
          `${String(vlan).padStart(4)}    ${dotted(mac)}    DYNAMIC     Gi1/0/${port}`,
      ),
      `Total Mac Addresses for this criterion: ${rows.length}`,
    ].join('\n'),
    note: 'We’ve left out the STATIC rows, which are the switch itself.',
  };
}

function brief(net: Net): string {
  const rows = portsOf(net, 'rt01').map((name) => {
    const state = stateOf(net, 'rt01', name);
    const ip = interfaceAt(net, name)?.ip ?? 'unassigned';
    return `${name.padEnd(27)}${ip.padEnd(16)}YES NVRAM  ${said[state].padEnd(22)}${state === 'up' ? 'up' : 'down'}`;
  });
  return [
    'Interface                  IP-Address      OK? Method Status                Protocol',
    ...rows,
  ].join('\n');
}

function routeTable(net: Net): string {
  const all = routes(net, 'rt01').flatMap(({ to, length, via, out }) => {
    if (via) return [{ code: 'S', to, length, says: `[1/0] via ${via}` }];
    const says = `is directly connected, ${out.name}`;
    return [
      { code: 'C', to, length, says },
      { code: 'L', to: out.ip, length: 32, says },
    ];
  });
  const way = all.find(({ length }) => length === 0);
  const rest = all
    .filter((each) => each !== way)
    .sort((a, b) => number(a.to) - number(b.to) || a.length - b.length);
  const via = way?.says.split(' ').at(-1);
  return [
    'Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP',
    '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area',
    '       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2',
    '       E1 - OSPF external type 1, E2 - OSPF external type 2',
    '       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2',
    '       ia - IS-IS inter area, * - candidate default, U - per-user static route',
    '       o - ODR, P - periodic downloaded static route, H - NHRP, l - LISP',
    '       a - application route',
    '       + - replicated route, % - next hop override, p - overrides from PfR',
    '',
    way
      ? `Gateway of last resort is ${via} to network 0.0.0.0`
      : 'Gateway of last resort is not set',
    '',
    ...(way ? [`S*    0.0.0.0/0 ${way.says}`] : []),
    ...[...new Set(rest.map(({ to }) => family(to).join('/')))].flatMap((name) => {
      const [network = '', length = '8'] = name.split('/');
      const inside = rest.filter((each) => isIn(each.to, network, Number(length)));
      const masks = [...new Set(inside.map((each) => each.length))];
      const row = (gap: number) => (each: (typeof rest)[number]) =>
        `${each.code.padEnd(gap)}${each.to}/${each.length} ${each.says}`;
      // A whole network, as big as its class or bigger, stands by itself.
      if (inside.every((each) => each.length <= Number(length))) return inside.map(row(6));
      return [
        masks.length > 1
          ? `      ${name} is variably subnetted, ${inside.length} subnets, ${masks.length} masks`
          : `      ${network}/${masks[0]} is subnetted, ${inside.length} subnets`,
        ...inside.map(row(9)),
      ];
    }),
  ].join('\n');
}

/** The table is sorted by the old classes: 10.x is one network, and so is each 192.168.x. */
function family(ip: string): [network: string, length: number] {
  const first = Number(ip.split('.')[0]);
  const length = first < 128 ? 8 : first < 192 ? 16 : 24;
  return [networkOf(ip, length), length];
}

function arps(net: Net): string {
  const own = net.routers.rt01.interfaces
    .filter(({ name }) => stateOf(net, 'rt01', name) === 'up')
    .map(({ ip, mac, name }) => ({ ip, mac, on: name, age: '-' }));
  const met = arpTable(net, 'rt01').map((each) => ({ ...each, age: '0' }));
  return [
    'Protocol  Address          Age (min)  Hardware Addr   Type   Interface',
    ...[...own, ...met]
      .sort((a, b) => number(a.ip) - number(b.ip))
      .map(
        ({ ip, mac, on, age }) =>
          `Internet  ${ip.padEnd(15)}${age.padStart(10)}   ${dotted(mac)}  ARPA   ${on}`,
      ),
  ].join('\n');
}

function oneOf(net: Net, box: Box, name = ''): Result {
  const state = stateOf(net, box, name);
  const proto = state === 'up' ? 'up' : 'down';
  const extra =
    box === 'rt01'
      ? ''
      : ` (${state === 'up' ? 'connected' : state === 'off' ? 'disabled' : 'notconnect'})`;
  const it = interfaceAt(net, name);
  const about = box === 'sw01' ? portAt(net, name).name : '';
  return {
    text: [
      `${name} is ${said[state]}, line protocol is ${proto}${extra}`,
      ...(about ? [`  Description: ${about}`] : []),
      ...(it ? [`  Internet address is ${it.ip}/${it.length}`] : []),
      '  MTU 1500 bytes, BW 1000000 Kbit/sec, DLY 10 usec,',
      '     reliability 255/255, txload 1/255, rxload 1/255',
      it?.vlan
        ? `  Encapsulation 802.1Q Virtual LAN, Vlan ID  ${it.vlan}.`
        : portsOf(net, box).some((each) => each.startsWith(`${name}.`))
          ? '  Encapsulation 802.1Q Virtual LAN, Vlan ID  1., loopback not set'
          : '  Encapsulation ARPA, loopback not set',
    ].join('\n'),
    note: 'We’ve left out the counters that follow.',
  };
}

/** Only these two boxes speak it, so a firewall or a PC never shows up. */
function cdp(net: Net, box: Box): Result {
  const local = box === 'sw01' ? Object.keys(net.ports) : ['0', '1', '2'];
  const rows = local.flatMap((port) => {
    const end = { device: box, port };
    const far = lit(net, end) ? runOf(net, end)?.at(-1)?.to : undefined;
    if (!far || (far.device !== 'sw01' && far.device !== 'rt01')) return [];
    const at = (device: string, port: string) => `Gig ${device === 'sw01' ? '1/0' : '0'}/${port}`;
    const [able, platform] = far.device === 'sw01' ? ['S I', 'WS-C2960X'] : ['R S I', 'CISCO2911'];
    return [
      `${far.device.padEnd(18)}${at(box, port).padEnd(14)}${'144'.padEnd(13)}${able.padEnd(11)}${platform.padEnd(11)}${at(far.device, far.port)}`,
    ];
  });
  return [
    'Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge',
    '                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone',
    '',
    'Device ID         Local Intrfce Holdtme    Capability   Platform   Port ID',
    ...rows,
  ].join('\n');
}

function settingsOf(net: Net, box: Box, name: string): string[] {
  if (box === 'sw01') {
    const { name: about, on, vlan, trunk, kept } = portAt(net, name);
    const list = trunk ?? kept;
    return [
      `interface ${name}`,
      ...(about ? [` description ${about}`] : []),
      ...(vlan !== 1 ? [` switchport access vlan ${vlan}`] : []),
      ...(list && list.length < LAST ? [` switchport trunk allowed vlan ${listed(list)}`] : []),
      ` switchport mode ${trunk ? 'trunk' : 'access'}`,
      ...(on ? [] : [' shutdown']),
    ];
  }
  const it = interfaceAt(net, name);
  return [
    `interface ${name}`,
    ...(it?.vlan ? [` encapsulation dot1Q ${it.vlan}`] : []),
    it ? ` ip address ${it.ip} ${mask(it.length)}` : ' no ip address',
    ...(it?.relay ?? []).map((ip) => ` ip helper-address ${ip}`),
    ...(it ? [' no ip proxy-arp'] : []),
    ...(stateOf(net, box, name) === 'off' && (!it?.vlan || it.shut) ? [' shutdown'] : []),
  ];
}

const sized = (lines: string[]) => {
  const body = ['!', ...lines, 'end'].join('\n');
  return `Building configuration...\n\nCurrent configuration : ${body.length} bytes\n${body}`;
};

function config(net: Net, box: Box): Result {
  const made = Object.entries(net.vlans).filter(([id]) => id !== '1');
  return {
    text: sized([
      `hostname ${box}`,
      '!',
      // Otherwise a switch keeps its VLANs in a file of their own, and not in here.
      ...(box === 'sw01' ? ['vtp mode transparent', '!'] : []),
      ...(box === 'sw01' ? made.flatMap(([id, name]) => [`vlan ${id}`, ` name ${name}`, '!']) : []),
      ...portsOf(net, box).flatMap((name) => [...settingsOf(net, box, name), '!']),
      ...(box === 'rt01'
        ? net.routers.rt01.routes.map(
            ({ to, length, via }) => `ip route ${to} ${mask(length)} ${via}`,
          )
        : []),
      ...(box === 'rt01' ? ['!'] : []),
    ]),
    note: 'Only the parts that matter here. A real one also has passwords, logging and more.',
  };
}

function ping({ net, args: [to = '', source], log }: Call): Result {
  const known = net.met.rt01 ?? [];
  const from =
    source &&
    net.routers.rt01.interfaces.some(
      ({ ip, name }) => ip === source && stateOf(net, 'rt01', name) === 'up',
    );
  if (source && !from)
    return '% Invalid source address- IP address not on any of our up interfaces';
  const asked = ask(net, 'rt01', to, 'Ping', source);
  const { there } = asked;
  const next = there.met[0]?.[1];
  remember(net, asked, 'Ping', to, log);
  const last = there.hops.at(-1);
  const refused =
    !asked.ok &&
    last &&
    (there.end.is === 'no route' || there.end.is === 'no neighbour') &&
    hearsFrom(net, 'rt01', last, there.source).ok;
  // The first one is lost while the router asks who has the next address.
  const slow = asked.ok && next !== undefined && !known.includes(next);
  const [marks, came] = asked.ok
    ? slow
      ? ['.!!!!', 4]
      : ['!!!!!', 5]
    : [refused ? 'U.U.U' : '.....', 0];
  return {
    text: [
      'Type escape sequence to abort.',
      `Sending 5, 100-byte ICMP Echos to ${to}, timeout is 2 seconds:`,
      ...(source ? [`Packet sent with a source address of ${source} `] : []),
      marks,
      `Success rate is ${Number(came) * 20} percent (${came}/5)${asked.ok ? ', round-trip min/avg/max = 1/1/4 ms' : ''}`,
    ].join('\n'),
    ...(slow && {
      note: 'The first dot is normal: the router was still asking who has the next address.',
    }),
  };
}

// ── Reading a line ─────────────────────────────────────────────────────────────────────────────

interface Token {
  text: string;
  at: number;
}

function tokens(line: string): Token[] {
  const found = [...line.matchAll(/\S+/g)].map(({ 0: text, index }) => ({ text, at: index }));
  // `gi 1/0/3` is the same as `gi1/0/3`.
  return found.flatMap((token, i) => {
    const [before, next] = [found[i - 1], found[i + 1]];
    const isName = (each?: Token) => !!each && /^gi?[a-z]*$/i.test(each.text);
    const isNumber = (each?: Token) => !!each && /^\d+\/[\d/.]+$/.test(each.text);
    if (isName(before) && isNumber(token)) return [];
    return isName(token) && isNumber(next)
      ? [{ text: `${token.text}${next?.text}`, at: token.at }]
      : [token];
  });
}

const isSlot = (word: string) => word.startsWith('<');

function fits(net: Net, box: Box, slot: string, typed: string): string | undefined {
  switch (slot) {
    case '<if>':
      return find(net, box, typed);
    case '<ip>':
      return isAddress(typed) ? typed : undefined;
    case '<mask>':
      return isAddress(typed) && lengthOf(typed) !== undefined ? typed : undefined;
    case '<n>':
      return /^\d+$/.test(typed) && Number(typed) >= 1 && Number(typed) <= LAST ? typed : undefined;
    case '<vlans>':
      return /^[\d,-]+$/.test(typed) ? typed : undefined;
    default:
      return typed;
  }
}

interface Reading {
  left: { command: Command; words: string[]; args: string[] }[];
  wrong?: Token;
  unclear?: true;
}

/** Follows a line word by word. Any clear start of a word will do, as on a real one. */
function read(net: Net, box: Box, mode: Mode, line: string): Reading {
  const typed = tokens(line);
  let left: Reading['left'] = commands
    .filter((each) => each.in.includes(mode) && (!each.on || each.on === box))
    .map((command) => ({ command, words: command.say.split(' '), args: [] }));
  for (const [i, token] of typed.entries()) {
    if (left.some(({ words }) => words[i] === '<text>')) {
      const rest = line.slice(token.at).trim();
      return {
        left: left.map((each) => ({ ...each, words: each.words.slice(0, i), args: [rest] })),
      };
    }
    const want = token.text.toLowerCase();
    const literal = left.filter(({ words }) => {
      const word = words[i];
      return word && !isSlot(word) && word.startsWith(want);
    });
    const exact = literal.filter(({ words }) => words[i] === want);
    const next = exact.length > 0 ? exact : literal;
    if (new Set(next.map(({ words }) => words[i])).size > 1) return { left: [], unclear: true };
    const slots = left.flatMap((each) => {
      const word = each.words[i];
      if (!word || !isSlot(word)) return [];
      const value = fits(net, box, word, token.text);
      return value === undefined ? [] : [{ ...each, args: [...each.args, value] }];
    });
    left = next.length > 0 ? next : slots;
    if (left.length === 0) return { left, wrong: token };
  }
  return { left };
}

const words: Record<string, string> = {
  access: 'Set access mode characteristics of the interface',
  add: 'add VLANs to the current list',
  address: 'Set the IP address of an interface',
  'address-table': 'MAC forwarding table',
  all: 'all VLANs',
  allowed: 'Set allowed VLAN characteristics when interface is in trunking mode',
  arp: 'ARP table',
  brief: 'Brief summary of status',
  cdp: 'CDP information',
  configure: 'Enter configuration mode',
  description: 'Interface specific description',
  disable: 'Turn off privileged commands',
  enable: 'Turn on privileged commands',
  end: 'Exit from configure mode',
  exit: 'Go back one level',
  'helper-address': 'Specify a destination address for UDP broadcasts',
  interface: 'IP interface status and configuration',
  interfaces: 'Interface status and configuration',
  ip: 'IP information',
  mac: 'MAC configuration',
  memory: 'Write to NV memory',
  mode: 'Set trunking mode of the interface',
  name: 'Ascii name of the VLAN',
  neighbors: 'CDP neighbor entries',
  no: 'Negate a command or set its defaults',
  ping: 'Send echo messages',
  remove: 'remove VLANs from the current list',
  route: 'IP routing table',
  'running-config': 'Current operating configuration',
  show: 'Show running system information',
  shutdown: 'Shutdown the selected interface',
  source: 'specify source address or name',
  status: 'Show interface line status',
  switchport: 'Set switching mode characteristics',
  terminal: 'Configure from the terminal',
  trunk: 'Show or set trunking',
  vlan: 'VLANs',
  write: 'Write running configuration to memory',
  '<if>': 'An interface, such as Gi1/0/3',
  '<ip>': 'IP address',
  '<mask>': 'Network mask',
  '<n>': 'VLAN ID',
  '<text>': 'Up to the end of the line',
  '<vlans>': 'VLAN IDs, such as 8,12',
};

const slotNames: Record<string, string> = {
  '<ip>': 'A.B.C.D',
  '<mask>': 'A.B.C.D',
  '<n>': '<1-4094>',
  '<text>': 'LINE',
  '<vlans>': 'WORD',
  '<if>': 'GigabitEthernet',
};

/** What `?` lists: every word that could come next, or every end of the word that was begun. */
export function help(net: Net, box: Box, { mode }: Cli, line: string): string {
  const inner = mode === 'user' || mode === 'exec' ? '' : (/^\s*do\s+/i.exec(line)?.[0] ?? '');
  const text = line.slice(inner.length);
  const begun = /\s$/.test(text) || text === '' ? '' : (/\S+$/.exec(text)?.[0] ?? '');
  const before = text.slice(0, text.length - begun.length);
  const { left, unclear } = read(net, box, inner ? 'exec' : mode, before);
  if (unclear) return `% Ambiguous command:  "${text.trim()}"`;
  const at = tokens(before).length;
  const next = [...new Set(left.map(({ words }) => words[at] ?? '<cr>'))].sort();
  if (begun) {
    const ends = next.filter((word) => !isSlot(word) && word.startsWith(begun.toLowerCase()));
    return ends.length > 0 ? ends.join('  ') : '% Unrecognized command';
  }
  if (next.length === 0) return '% Unrecognized command';
  const name = (word: string) => slotNames[word] ?? word;
  const wide = Math.max(...next.map((word) => name(word).length));
  return next
    .map((word) => `  ${name(word).padEnd(wide)}  ${words[word] ?? ''}`.trimEnd())
    .join('\n');
}

/** The line with its last word finished, when only one word fits. */
export function complete(net: Net, box: Box, { mode }: Cli, line: string): string {
  const begun = /\S+$/.exec(line)?.[0];
  if (!begun) return line;
  const before = line.slice(0, line.length - begun.length);
  const inner = mode !== 'user' && mode !== 'exec' && /^\s*do\s/i.test(before);
  const start = inner ? before.replace(/^\s*do\s+/i, '') : before;
  const { left } = read(net, box, inner ? 'exec' : mode, start);
  const at = tokens(start).length;
  const ends = new Set(
    left
      .map(({ words }) => words[at] ?? '<')
      .filter((word) => word.startsWith(begun.toLowerCase())),
  );
  const [only] = ends;
  return ends.size === 1 && only ? `${before}${only} ` : line;
}

export function type(net: Net, box: Box, cli: Cli, line: string, log: Moved[] = []): Reply {
  const stay = (text: string, note?: string): Reply => ({ text, cli, ...(note && { note }) });
  if (!line.trim()) return stay('');
  const inner = cli.mode === 'user' || cli.mode === 'exec' ? null : /^\s*do\s+/i.exec(line);
  const skip = inner?.[0].length ?? 0;
  const text = line.slice(skip);
  const mode = inner ? 'exec' : cli.mode;
  const { left: found, wrong, unclear } = read(net, box, mode, text);
  if (unclear) return stay(`% Ambiguous command:  "${line.trim()}"`);
  if (wrong) {
    const elsewhere = whereElse(net, box, mode, text);
    const caret = ' '.repeat(prompt(box, cli).length + skip + wrong.at);
    return stay(
      `${caret}^\n% Invalid input detected at '^' marker.\n`,
      /^\d+$/.test(wrong.text)
        ? `VLAN numbers go from 1 to ${LAST}.`
        : (elsewhere ?? 'This console has only part of what a real one knows. Type ? to list it.'),
    );
  }
  const count = tokens(text).length;
  const whole = found.find(
    ({ command, words }) => words.length === count || command.say.includes('<text>'),
  );
  if (!whole || (whole.command.say.includes('<text>') && whole.args.length === 0)) {
    return stay('% Incomplete command.\n', 'Type a space and ? after it to see what can follow.');
  }
  const result = whole.command.run({ net, box, cli, args: whole.args, log });
  if (typeof result === 'string') return stay(result);
  if ('go' in result) return { text: result.text ?? '', cli: inner ? cli : result.go };
  return stay(result.text, result.note);
}

/** A right command in the wrong place is the most common slip, so say where it belongs. */
function whereElse(net: Net, box: Box, mode: Mode, line: string): string | undefined {
  const places: [Mode, string][] = [
    ['exec', mode === 'user' ? 'after enable' : 'outside configuration, or here with do in front'],
    ['config', 'after configure terminal'],
    ['if', 'after interface and its name, in configuration'],
  ];
  const place = places.find(([each]) => {
    if (each === mode) return false;
    const { left, wrong, unclear } = read(net, box, each, line);
    return !wrong && !unclear && left.length > 0;
  });
  return place && `That’s a command, and it works ${place[1]}.`;
}
