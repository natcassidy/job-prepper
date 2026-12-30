import type { Box } from './ios';
import type { Change } from './lab';
import { type End, type HostId, type Net, servers, site } from './net';

/**
 * SPOILERS. Everything that can be wrong, and where. The facts behind them are in docs/facts.md.
 *
 * Nobody describes the trouble: the screens in the picture show it. What's written here is only read
 * afterwards.
 */
export interface Fault {
  id: string; // it's saved, so it never changes
  topic: 'cables' | 'switch' | 'addresses' | 'routes' | 'dns' | 'firewall';
  change: (net: Net) => void;
  was: string;
  seen: Clue[]; // where it showed
  fix: string;
  mend: (Change | Typed)[]; // the same, done. The tests do it
}

/** A place where it showed. With a command, what it `shows` is checked against what it prints. */
export interface Clue {
  on?: HostId | Box;
  type?: string;
  shows?: string;
  says: string;
}

export interface Typed {
  do: 'type';
  on: HostId | Box;
  line: string;
}

const pcs = {
  teach: {
    id: 'teach',
    name: 'RM12-TEACH',
    jack: '12-03',
    port: '3',
    vlan: 12,
    peer: '10.20.12.20',
    way: '10.20.12.1',
  },
  student: {
    id: 'student',
    name: 'RM12-01',
    jack: '12-05',
    port: '5',
    vlan: 12,
    peer: '10.20.12.5',
    way: '10.20.12.1',
  },
  dana: {
    id: 'dana',
    name: 'LT-DANA',
    jack: 'S-07',
    port: '13',
    vlan: 8,
    peer: '10.20.8.1',
    way: '10.20.8.1',
  },
} as const;
type Pc = (typeof pcs)[keyof typeof pcs];
const { teach, student, dana } = pcs;

const on = (box: Box, ...lines: string[]): Typed[] =>
  lines.map((line) => ({ do: 'type', on: box, line }));
const conf = (box: Box, ...lines: string[]) =>
  on(box, 'enable', 'configure terminal', ...lines, 'end');
const renew = (pc: Pc): Typed => ({ do: 'type', on: pc.id, line: 'ipconfig /renew' });
const release = (pc: Pc): Typed => ({ do: 'type', on: pc.id, line: 'ipconfig /release' });

function typeIn(net: Net, { id }: Pc, typed: { gateway?: string; dns?: string; length?: number }) {
  const host = net.hosts[id];
  if (host.lease) host.typed = { ...host.lease, ...typed };
  delete host.lease;
  net.leases = net.leases.filter(({ name }) => name !== host.name);
}

/** No lease, as after a week off. */
function forget(net: Net, { id }: Pc) {
  const host = net.hosts[id];
  delete host.lease;
  net.leases = net.leases.filter(({ name }) => name !== host.name);
}

const pull = (net: Net, id: string, side: 0 | 1) => {
  const cable = net.cables[id];
  if (cable) cable.ends[side] = null;
};

// ── Cables ───────────────────────────────────────────────────────────────────────────────────────

const loose = (
  id: string,
  cable: string,
  side: 0 | 1,
  end: End,
  where: string,
  pc?: Pc,
): Fault => ({
  id,
  topic: 'cables',
  change: (net) => pull(net, cable, side),
  was: `A cable had come out of ${where}.`,
  seen: pc
    ? [
        {
          on: pc.id,
          type: 'ipconfig',
          shows: 'Media disconnected',
          says: 'Windows sees no link at all, so nothing further along can be the first problem.',
        },
        {
          on: 'sw01',
          type: 'show interfaces status',
          shows: `Gi1/0/${pc.port}`,
          says: `Port ${pc.port} says notconnect: it’s turned on, and there’s nothing live at the other end.`,
        },
        {
          says: 'Both lights are off. A link needs every piece between the PC and the switch: desk lead, wall socket, patch panel, patch lead.',
        },
      ]
    : [
        {
          on: 'rt01',
          type: 'show ip interface brief',
          shows: 'down',
          says: 'A cable that’s out shows as down, and not as administratively down.',
        },
        {
          says: 'Every desk went out at the same time, so it had to be something they share.',
        },
      ],
  fix: 'Plug it back in.',
  mend: [{ do: 'plug', cable, end }],
});

/** The patch lead is in the hole beside the right one. */
const beside = (id: string, pc: Pc, wrong: string): Fault => ({
  id,
  topic: 'cables',
  change: (net) => {
    const cable = net.cables[pc.id];
    if (cable) cable.ends[0] = { device: 'patch', port: wrong };
  },
  was: `On the patch panel, the lead for ${pc.jack} was plugged into ${wrong}. The socket in the wall led to a hole with nothing in it.`,
  seen: [
    {
      on: pc.id,
      type: 'ipconfig',
      shows: 'Media disconnected',
      says: 'No link, although the desk lead is in at both ends.',
    },
    {
      says: `The wall socket says ${pc.jack}. On the patch panel, the hole with that number was empty.`,
    },
  ],
  fix: `Move the lead to ${pc.jack} on the patch panel.`,
  mend: [
    { do: 'unplug', end: { device: 'patch', port: wrong } },
    { do: 'plug', cable: pc.id, end: { device: 'patch', port: pc.jack } },
  ],
});

/** The desk lead is in the other socket of the plate, and that one leads nowhere. */
const deadSocket = (id: string, pc: Pc, wrong: string): Fault => ({
  id,
  topic: 'cables',
  change: (net) => {
    const cable = net.cables[`${pc.id}Desk`];
    if (cable) cable.ends[1] = { device: 'wall', port: wrong };
  },
  was: `${pc.name} was plugged into wall socket ${wrong}. Nothing connects that one to the switch.`,
  seen: [
    {
      on: pc.id,
      type: 'ipconfig',
      shows: 'Media disconnected',
      says: 'No link. The PC can’t tell whether that’s the cable, the wall or the switch.',
    },
    { says: `On the patch panel, ${wrong} had no lead in it. ${pc.jack} did.` },
  ],
  fix: `Use wall socket ${pc.jack}, or patch ${wrong} through to a switch port that’s set up for it.`,
  mend: [
    { do: 'unplug', end: { device: 'wall', port: wrong } },
    { do: 'plug', cable: `${pc.id}Desk`, end: { device: 'wall', port: pc.jack } },
  ],
});

// ── Switch ───────────────────────────────────────────────────────────────────────────────────────

const portOff = (id: string, pc: Pc): Fault => ({
  id,
  topic: 'switch',
  change: (net) => {
    const port = net.ports[pc.port];
    if (port) port.on = false;
  },
  was: `Port Gi1/0/${pc.port} on sw01 was shut down. Every cable was fine.`,
  seen: [
    {
      on: 'sw01',
      type: 'show interfaces status',
      shows: 'disabled',
      says: 'Disabled means that somebody turned the port off. A cable that’s out says notconnect.',
    },
    {
      on: pc.id,
      type: 'ipconfig',
      shows: 'Media disconnected',
      says: 'From the PC, both look the same.',
    },
  ],
  fix: `On sw01: interface gi1/0/${pc.port}, then no shutdown.`,
  mend: conf('sw01', `interface gi1/0/${pc.port}`, 'no shutdown'),
});

const wrongVlan = (id: string, pc: Pc, vlan: number): Fault => ({
  id,
  topic: 'switch',
  change: (net) => {
    const port = net.ports[pc.port];
    if (port) port.vlan = vlan;
    forget(net, pc);
  },
  was: `Port Gi1/0/${pc.port} was in VLAN ${vlan}, and that room uses VLAN ${pc.vlan}. The light was on, and the PC was alone in the wrong network.`,
  seen: [
    {
      on: pc.id,
      type: 'ipconfig',
      shows: 'Autoconfiguration IPv4 Address',
      says: '169.254 means that Windows asked for an address and nobody answered. The link itself is up.',
    },
    {
      on: 'sw01',
      type: 'show vlan brief',
      shows: 'ROOM12',
      says: `Gi1/0/${pc.port} was listed under VLAN ${vlan}.`,
    },
  ],
  fix: `On sw01: interface gi1/0/${pc.port}, then switchport access vlan ${pc.vlan}. Windows asks for an address again after a while, or at once with ipconfig /renew.`,
  mend: [
    ...conf('sw01', `interface gi1/0/${pc.port}`, `switchport access vlan ${pc.vlan}`),
    renew(pc),
  ],
});

const trunk = (id: string, out: Pc, kept: number, who: string): Fault => ({
  id,
  topic: 'switch',
  change: (net) => {
    const port = net.ports[24];
    if (port) port.trunk = [kept];
  },
  was: `The trunk from sw01 to rt01 carried only VLAN ${kept}. Everything in VLAN ${out.vlan} stopped at the switch.`,
  seen: [
    {
      on: out.id,
      type: `ping ${out.way}`,
      shows: 'Destination host unreachable',
      says: `${who} couldn’t reach its own gateway, and the other room could, over the same cable.`,
    },
    {
      on: 'sw01',
      type: 'show interfaces trunk',
      shows: 'Vlans allowed on trunk',
      says: `VLAN ${out.vlan} was missing from the list of what’s allowed.`,
    },
  ],
  fix: `On sw01: interface gi1/0/24, then switchport trunk allowed vlan add ${out.vlan}. Without add, the new list replaces the old one. That’s often how this happens.`,
  mend: conf('sw01', 'interface gi1/0/24', `switchport trunk allowed vlan add ${out.vlan}`),
});

// ── Addresses ────────────────────────────────────────────────────────────────────────────────────

const typedIn = (
  id: string,
  topic: Fault['topic'],
  pc: Pc,
  wrong: { gateway?: string; dns?: string; length?: number },
  was: string,
  seen: Clue[],
): Fault => ({
  id,
  topic,
  change: (net) => typeIn(net, pc, wrong),
  was,
  seen,
  fix: 'In the IPv4 properties of its network card, choose “Obtain an IP address automatically”.',
  mend: [{ do: 'settings', on: pc.id, typed: null }],
});

const wrongGateway = (id: string, pc: Pc, gateway: string) =>
  typedIn(
    id,
    'addresses',
    pc,
    { gateway },
    `Somebody had typed in the settings of ${pc.name}, with ${gateway} as the default gateway. Nothing has that address, so it had no way out of its own network.`,
    [
      {
        on: pc.id,
        type: 'ipconfig /all',
        shows: `Default Gateway . . . . . . . . . : ${gateway}`,
        says: `The gateway should be ${pc.way}. “DHCP Enabled: No” shows that it was typed in.`,
      },
      {
        on: pc.id,
        type: `ping ${servers.dns}`,
        shows: 'Destination host unreachable',
        says: `The reply comes from ${pc.name} itself: it asked for its gateway, and nobody answered.`,
      },
    ],
  );

const wrongMask = (id: string, pc: Pc) =>
  typedIn(
    id,
    'addresses',
    pc,
    { length: 16 },
    `${pc.name} had the mask 255.255.0.0. That makes every 10.20 address look local, so it asked for the servers on its own network and never used its gateway. Many Cisco routers would answer for the servers and hide the mistake, which is called proxy ARP. On rt01 that’s turned off.`,
    [
      {
        on: pc.id,
        type: 'ipconfig',
        shows: '255.255.0.0',
        says: 'The mask should be 255.255.255.0. The address and the gateway were right.',
      },
      {
        on: pc.id,
        type: 'route print',
        shows: '10.20.0.0      255.255.0.0',
        says: 'On-link means “it’s right here”. The servers aren’t.',
      },
    ],
  );

const scopeFull = (id: string, pc: Pc, name: string, last: number, guests: number[]): Fault => ({
  id,
  topic: 'addresses',
  change: (net) => {
    forget(net, pc);
    const scope = net.scopes.find((each) => each.name === name);
    if (!scope) return;
    const start = scope.network.replace(/\d+$/, '');
    const first = Number(scope.first.split('.').at(-1));
    scope.last = `${start}${last}`;
    const taken = new Set(net.leases.map(({ ip }) => ip));
    for (let i = first; i <= last; i++) {
      const ip = `${start}${i}`;
      if (taken.has(ip)) continue;
      const n = i - first + 1;
      const hex = (0x80 + n).toString(16).toUpperCase();
      net.leases.push({ ip, name: `VISITOR-${n}`, mac: `00-00-5E-00-53-${hex}` });
    }
    for (const guest of guests)
      net.leases = net.leases.filter(({ ip }) => ip !== `${start}${guest}`);
  },
  was: `The DHCP scope ${name} had run out of addresses. Visitors’ laptops held the last ones, so ${pc.name} got none.`,
  seen: [
    {
      on: pc.id,
      type: 'ipconfig',
      shows: 'Autoconfiguration IPv4 Address',
      says: 'It has a link, and nobody gave it an address.',
    },
    {
      says: 'In DHCP on DNS01, Address Leases held one row for every address in the pool.',
    },
  ],
  fix: 'In DHCP on DNS01, give the scope a later end address, or delete leases that nobody uses. Then the PC can ask again.',
  mend: [
    {
      do: 'range',
      scope: name,
      first: name === 'Staff' ? '10.20.8.50' : '10.20.12.5',
      last: name === 'Staff' ? '10.20.8.150' : '10.20.12.150',
    },
    renew(pc),
  ],
});

const noHelper = (id: string, pc: Pc, who: string): Fault => ({
  id,
  topic: 'addresses',
  change: (net) => {
    const it = net.routers.rt01.interfaces.find(({ vlan }) => vlan === pc.vlan);
    if (it) delete it.relay;
    for (const each of Object.values(pcs)) if (each.vlan === pc.vlan) forget(net, each);
  },
  was: `rt01 had no helper address for VLAN ${pc.vlan}. A request for an address is a broadcast, and a router doesn’t pass those on unless it’s told where to.`,
  seen: [
    {
      on: pc.id,
      type: 'ipconfig',
      shows: 'Autoconfiguration IPv4 Address',
      says: `${who} had no address, with the link and the VLAN both right.`,
    },
    {
      on: 'rt01',
      type: 'ping 10.20.0.10',
      shows: 'Success rate is',
      says: 'The router itself could reach the DHCP server.',
    },
    {
      says: 'In show running-config, the other room’s interface had an ip helper-address line, and this one didn’t.',
    },
  ],
  fix: `On rt01: interface gi0/0.${pc.vlan}, then ip helper-address 10.20.0.10.`,
  mend: [
    ...conf('rt01', `interface gi0/0.${pc.vlan}`, 'ip helper-address 10.20.0.10'),
    ...Object.values(pcs)
      .filter(({ vlan }) => vlan === pc.vlan)
      .map(renew),
  ],
});

const wrongOption = (id: string, name: string, vlan: number, gateway: string): Fault => ({
  id,
  topic: 'addresses',
  change: (net) => {
    const scope = net.scopes.find((each) => each.name === name);
    if (scope) scope.gateway = gateway;
    for (const pc of Object.values(pcs)) {
      const { lease } = net.hosts[pc.id];
      if (pc.vlan === vlan && lease) lease.gateway = gateway;
    }
  },
  was: `The DHCP scope ${name} gave out ${gateway} as the router. Every PC in the room did as it was told, and had no way out.`,
  seen: [
    {
      on: vlan === 12 ? 'teach' : 'dana',
      type: 'ipconfig /all',
      shows: `Default Gateway . . . . . . . . . : ${gateway}`,
      says: '“DHCP Enabled: Yes” says that the server handed it out. So the PC isn’t the place to fix it.',
    },
  ],
  fix: `In DHCP on DNS01, set option 003 Router of the scope to 10.20.${vlan}.1. A PC keeps the old one until it asks again, so run ipconfig /release and then ipconfig /renew on each.`,
  mend: [
    { do: 'options', scope: name, gateway: `10.20.${vlan}.1`, dns: servers.dns },
    ...Object.values(pcs)
      .filter((pc) => pc.vlan === vlan)
      .flatMap((pc) => [release(pc), renew(pc)]),
  ],
});

// ── Routes ───────────────────────────────────────────────────────────────────────────────────────

const noWayBack = (id: string, pc: Pc, who: string, slip?: string): Fault => ({
  id,
  topic: 'routes',
  change: (net) => {
    const { fw01 } = net.routers;
    const to = `10.20.${pc.vlan}.0`;
    fw01.routes = fw01.routes.filter((each) => each.to !== to);
    if (slip) fw01.routes.push({ to: slip, length: 24, via: '10.20.255.1' });
  },
  was: `fw01 had no route back to 10.20.${pc.vlan}.0${slip ? `. Somebody had typed ${slip}` : ''}. Requests got to the servers, and the answers stopped at the firewall. Some firewalls check the way back first, and stop the request already.`,
  seen: [
    {
      on: pc.id,
      type: 'tracert 10.20.4.32',
      shows: 'Request timed out',
      says: `From ${who}, rt01 answered and nothing after it did.`,
    },
    {
      on: 'rt01',
      type: 'ping 10.20.4.32',
      shows: 'round-trip',
      says: 'From rt01 itself it worked. Its own address is in a network that fw01 is connected to.',
    },
    { says: 'Under Routes on fw01, the other room was there and this one wasn’t.' },
  ],
  fix: `On fw01, add a route to 10.20.${pc.vlan}.0/24 with gateway 10.20.255.1.`,
  mend: [{ do: 'add route', to: `10.20.${pc.vlan}.0`, length: 24, via: '10.20.255.1' }],
});

const noWayThere = (id: string, to: string, what: string): Fault => ({
  id,
  topic: 'routes',
  change: (net) => {
    const { rt01 } = net.routers;
    rt01.routes = rt01.routes.filter((each) => each.to !== to);
  },
  was: `rt01 had no route to ${to}, where ${what} is.`,
  seen: [
    {
      on: 'teach',
      type: `ping ${to === '10.20.4.0' ? servers.site : servers.dns}`,
      shows: 'Reply from 10.20.12.1: Destination host unreachable.',
      says: 'The reply comes from rt01, and not from the PC itself. So the packet got as far as rt01, and rt01 had nowhere to send it. A Cisco router says “host unreachable” when it has no route.',
    },
    {
      on: 'rt01',
      type: 'show ip route',
      shows: 'S        10.20.',
      says: `${to} wasn’t on the list.`,
    },
  ],
  fix: `On rt01: ip route ${to} 255.255.255.0 10.20.255.2`,
  mend: conf('rt01', `ip route ${to} 255.255.255.0 10.20.255.2`),
});

const interfaceOff = (id: string, name: string, shows: string, says: string): Fault => ({
  id,
  topic: 'routes',
  change: (net) => {
    const { rt01 } = net.routers;
    const it = rt01.interfaces.find((each) => each.name === name);
    if (it?.vlan) it.shut = true;
    else rt01.shut.push(it?.port ?? '');
  },
  was: `${name} on rt01 was shut down.`,
  seen: [
    { on: 'rt01', type: 'show ip interface brief', shows: 'administratively down', says },
    {
      on: 'rt01',
      type: 'show ip route',
      shows,
      says: 'A router drops every route that needs an interface that’s down.',
    },
  ],
  fix: `On rt01: interface ${name.replace('GigabitEthernet', 'gi')}, then no shutdown.`,
  mend: conf('rt01', `interface ${name}`, 'no shutdown'),
});

// ── DNS ──────────────────────────────────────────────────────────────────────────────────────────

const wrongDns = (id: string, pc: Pc) =>
  typedIn(
    id,
    'dns',
    pc,
    { dns: '10.20.0.2' },
    `${pc.name} was set to ask 10.20.0.2 for names. No DNS server has that address.`,
    [
      {
        on: pc.id,
        type: `nslookup ${site}`,
        shows: 'DNS request timed out.',
        says: 'The name fails, and the line above says which server it asked.',
      },
      {
        on: pc.id,
        type: `ping ${servers.site}`,
        shows: 'Reply from 10.20.4.32',
        says: 'The address works. So the network is fine, and only the name isn’t.',
      },
      {
        says: 'The browser said “No internet”, because there’s no way out from this building. Where there is one, Chrome says DNS_PROBE_FINISHED_BAD_CONFIG for this.',
      },
    ],
  );

const wrongRecord = (id: string, ip: string): Fault => ({
  id,
  topic: 'dns',
  change: (net) => {
    net.records[site] = ip;
  },
  was: `The DNS record for ${site} said ${ip}. The server has ${servers.site}.`,
  seen: [
    {
      on: 'teach',
      type: `nslookup ${site}`,
      shows: ip,
      says: 'DNS answered at once, with an address that nothing has.',
    },
    {
      on: 'teach',
      type: 'nslookup lms01.centre.test',
      shows: servers.site,
      says: 'The server’s own name still gave the right one.',
    },
  ],
  fix: `In DNS Manager on DNS01, set the record lms to ${servers.site}. A PC that already looked it up can keep the old answer for a while. ipconfig /flushdns clears it.`,
  mend: [{ do: 'record', name: site, ip: servers.site }],
});

// ── Firewall ─────────────────────────────────────────────────────────────────────────────────────

const blocks = (id: string, name: string, from: string[], pc: Pc): Fault => ({
  id,
  topic: 'firewall',
  change: (net) => {
    net.rules.unshift({
      name,
      from,
      to: ['10.20.4.32/32'],
      service: 'HTTPS',
      allow: false,
      on: true,
    });
  },
  was: `The rule “${name}” was at the top of the list on fw01, and it blocked the site. Rules are read from the top, and the first one that fits decides.`,
  seen: [
    {
      on: pc.id,
      type: 'Test-NetConnection 10.20.4.32 -Port 443',
      shows: 'PingSucceeded          : True',
      says: 'Ping gets there and port 443 doesn’t. The path is fine, so something is choosing.',
    },
    { says: 'The firewall’s log named the rule beside each attempt.' },
  ],
  fix: 'On fw01, turn the rule off.',
  mend: [{ do: 'rule', at: 0, on: false }],
});

const allowOff = (id: string, name: string, clue: Clue): Fault => ({
  id,
  topic: 'firewall',
  change: (net) => {
    const rule = net.rules.find((each) => each.name === name);
    if (rule) rule.on = false;
  },
  was: `The rule “${name}” on fw01 was turned off. What no rule allows is blocked.`,
  seen: [clue, { says: 'The firewall’s log said “Everything else” beside each attempt.' }],
  fix: 'On fw01, turn the rule on.',
  mend: [{ do: 'rule', at: name === 'DNS' ? 1 : 3, on: true }],
});

export const faults: Fault[] = [
  loose(
    'loose-wall',
    'teachDesk',
    1,
    { device: 'wall', port: '12-03' },
    'wall socket 12-03',
    teach,
  ),
  loose('loose-pc', 'danaDesk', 0, { device: 'dana', port: '1' }, 'LT-DANA’s dock', dana),
  loose(
    'loose-patch',
    'student',
    0,
    { device: 'patch', port: '12-05' },
    '12-05 on the patch panel',
    student,
  ),
  loose('loose-switch', 'teach', 1, { device: 'sw01', port: '3' }, 'port 3 on sw01', teach),
  loose('loose-uplink', 'up', 1, { device: 'rt01', port: '0' }, 'port 0/0 on rt01'),
  loose('loose-core', 'core', 1, { device: 'fw01', port: '1' }, 'port 1 on fw01'),
  beside('beside-student', student, '12-06'),
  beside('beside-dana', dana, 'S-08'),
  deadSocket('socket-teach', teach, '12-04'),
  deadSocket('socket-dana', dana, 'S-08'),

  portOff('off-student', student),
  portOff('off-dana', dana),
  wrongVlan('vlan-teach', teach, 1),
  wrongVlan('vlan-dana', dana, 1),
  trunk('trunk-room', teach, 8, 'Room 12'),
  trunk('trunk-staff', dana, 12, 'The staff room'),

  wrongGateway('gateway-teach', teach, '10.20.12.254'),
  wrongGateway('gateway-dana', dana, '10.20.8.254'),
  wrongMask('mask-student', student),
  scopeFull('scope-room', teach, 'Room 12', 29, []),
  scopeFull('scope-staff', dana, 'Staff', 64, []),
  noHelper('helper-room', teach, 'Room 12'),
  noHelper('helper-staff', dana, 'The staff room'),
  wrongOption('option-room', 'Room 12', 12, '10.20.12.254'),

  noWayBack('back-room', teach, 'Room 12', '10.20.21.0'),
  noWayBack('back-staff', dana, 'the staff room'),
  noWayThere('there-web', '10.20.4.0', 'the learning site'),
  noWayThere('there-dns', '10.20.0.0', 'the DNS server'),
  interfaceOff(
    'shut-core',
    'GigabitEthernet0/1',
    'GigabitEthernet0/0.12',
    'Administratively down means that somebody turned it off.',
  ),
  interfaceOff(
    'shut-staff',
    'GigabitEthernet0/0.8',
    'GigabitEthernet0/0.12',
    'Only the staff room’s half of the port was off.',
  ),

  wrongDns('dns-student', student),
  wrongDns('dns-dana', dana),
  wrongRecord('record-near', '10.20.4.23'),
  wrongRecord('record-old', '10.20.4.15'),

  blocks('block-room', 'Exam week', ['10.20.12.0/24'], teach),
  blocks('block-all', 'Maintenance', [], dana),
  allowOff('allow-web', 'Learning site', {
    on: 'teach',
    type: 'Test-NetConnection 10.20.4.32 -Port 443',
    shows: 'TcpTestSucceeded       : False',
    says: 'Ping got there, the name worked, and port 443 was silent for everyone.',
  }),
  allowOff('allow-dns', 'DNS', {
    on: 'teach',
    type: `nslookup ${site}`,
    shows: 'DNS request timed out.',
    says: 'Ping reached the DNS server, and a question about a name didn’t.',
  }),
];
