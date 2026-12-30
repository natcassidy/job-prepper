/**
 * The network as plain data: every cable, card, port, route, rule and name. Nothing here is output.
 * Every light, table and reply is worked out from this in `flow.ts`, so nothing on screen can
 * disagree with anything else.
 */

export type HostId = 'teach' | 'student' | 'dana' | 'dns01' | 'lms01';
export type RouterId = 'rt01' | 'fw01';
export type DeviceId = HostId | RouterId | 'sw01';
/** A socket in a room, and the port for it on the patch panel. A cable in the wall joins the two. */
export type Passive = 'wall' | 'patch';

/** Somewhere a cable can go in. */
export interface End {
  device: DeviceId | Passive;
  port: string;
}

export interface Cable {
  label: string; // what's printed on both of its ends
  colour: string;
  ends: [End | null, End | null]; // null is hanging loose
}

/** A computer's own network settings. */
export interface Settings {
  ip: string;
  length: number; // of the network part. 24 is 255.255.255.0
  gateway: string;
  dns: string;
}

export interface Host {
  name: string;
  mac: string;
  fallback: string; // the address Windows gives itself when nobody hands one out
  lease?: Settings; // what the DHCP server handed out
  typed?: Settings; // settings somebody typed in, which win
  released?: true; // it gave its address back, and hasn't asked for another
}

/** A connection of a router. With a VLAN, it's one of several that share a port. */
export interface Interface {
  name: string;
  port: string;
  vlan?: number;
  ip: string;
  length: number;
  mac: string;
  relay?: string[]; // the DHCP servers that it passes requests on to
  shut?: true;
}

export interface StaticRoute {
  to: string;
  length: number;
  via: string;
}

export interface Router {
  name: string;
  interfaces: Interface[];
  routes: StaticRoute[];
  shut: string[]; // ports that are turned off
}

export interface SwitchPort {
  name: string;
  on: boolean;
  trunk?: number[]; // carries these VLANs, each frame marked with its own
  kept?: number[]; // the list for when it's a trunk again
  vlan: number; // or belongs to this one
}

export type Service = 'Ping' | 'DNS' | 'DHCP' | 'HTTPS' | `TCP ${number}`;

/** Read from the top. The first one that fits decides. */
export interface Rule {
  name: string;
  from: string[]; // networks as '10.20.12.0/24'. Empty is anywhere
  to: string[];
  service: Service | 'Any';
  allow: boolean;
  on: boolean;
}

export interface Blocked {
  from: string;
  to: string;
  service: Service;
  rule: string;
}

export interface Scope {
  name: string;
  network: string;
  length: number;
  first: string;
  last: string;
  gateway: string;
  dns: string;
}

export interface Lease {
  ip: string;
  name: string;
  mac: string;
}

export interface Net {
  cables: Record<string, Cable>;
  hosts: Record<HostId, Host>;
  vlans: Record<number, string>; // of sw01
  ports: Record<string, SwitchPort>; // of sw01
  routers: Record<RouterId, Router>;
  rules: Rule[]; // of fw01. Anything that no rule fits is blocked
  blocked: Blocked[]; // newest first
  scopes: Scope[]; // of the DHCP server on dns01
  leases: Lease[];
  records: Record<string, string>; // of the DNS server on dns01
  met: Partial<Record<DeviceId, string[]>>; // neighbours each one has talked to, by address
}

/** 00-00-5E-00-53-xx is set aside for examples, like the .test names. */
const mac = (last: string) => `00-00-5E-00-53-${last}`;

export const servers = { dns: '10.20.0.10', site: '10.20.4.32' };
export const site = 'lms.centre.test';
/** The switch port with the cable to the router. */
export const uplink = '24';

/** Where each room's sockets come out on the patch panel, from left to right. */
export const panel = [
  ...Array.from({ length: 12 }, (_, i) => `12-${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 12 }, (_, i) => `S-${String(i + 1).padStart(2, '0')}`),
];
/** The sockets on the walls that can be seen. The rest are behind desks nobody uses. */
export const walls = ['12-03', '12-04', '12-05', '12-06', 'S-07', 'S-08'];

const lease = (ip: string, network: string): Settings => ({
  ip,
  length: 24,
  gateway: `10.20.${network}.1`,
  dns: servers.dns,
});

const colours = { room: '#2f7fe6', staff: '#e8a712', core: '#c8cdd4', server: '#22a884' };
const link = (label: string, colour: keyof typeof colours, from: End, to: End): Cable => ({
  label,
  colour: colours[colour],
  ends: [from, to],
});

const spare = (vlan = 1): SwitchPort => ({ name: 'Spare', on: false, vlan });

/** Everything as it should be. A new copy each time, because it gets changed. */
export function healthy(): Net {
  const student = (n: number): Lease => ({
    ip: `10.20.12.${19 + n}`,
    name: `RM12-${String(n).padStart(2, '0')}`,
    mac: mac((0x13 + n).toString(16).toUpperCase()),
  });
  return {
    cables: {
      teachDesk: link(
        'Desk 12-03',
        'room',
        { device: 'teach', port: '1' },
        { device: 'wall', port: '12-03' },
      ),
      studentDesk: link(
        'Desk 12-05',
        'room',
        { device: 'student', port: '1' },
        { device: 'wall', port: '12-05' },
      ),
      danaDesk: link(
        'Desk S-07',
        'staff',
        { device: 'dana', port: '1' },
        { device: 'wall', port: 'S-07' },
      ),
      teach: link(
        '12-03',
        'room',
        { device: 'patch', port: '12-03' },
        { device: 'sw01', port: '3' },
      ),
      student: link(
        '12-05',
        'room',
        { device: 'patch', port: '12-05' },
        { device: 'sw01', port: '5' },
      ),
      dana: link(
        'S-07',
        'staff',
        { device: 'patch', port: 'S-07' },
        { device: 'sw01', port: '13' },
      ),
      up: link('UP-1', 'core', { device: 'sw01', port: uplink }, { device: 'rt01', port: '0' }),
      core: link('SR-1', 'core', { device: 'rt01', port: '1' }, { device: 'fw01', port: '1' }),
      dns: link('SR-2', 'server', { device: 'fw01', port: '2' }, { device: 'dns01', port: '1' }),
      lms: link('SR-3', 'server', { device: 'fw01', port: '3' }, { device: 'lms01', port: '1' }),
    },
    hosts: {
      teach: {
        name: 'RM12-TEACH',
        mac: mac('05'),
        fallback: '169.254.83.107',
        lease: lease('10.20.12.5', '12'),
      },
      student: {
        name: 'RM12-01',
        mac: mac('14'),
        fallback: '169.254.21.64',
        lease: lease('10.20.12.20', '12'),
      },
      dana: {
        name: 'LT-DANA',
        mac: mac('33'),
        fallback: '169.254.140.9',
        lease: lease('10.20.8.51', '8'),
      },
      dns01: {
        name: 'DNS01',
        mac: mac('0A'),
        fallback: '169.254.7.31',
        typed: lease(servers.dns, '0'),
      },
      lms01: {
        name: 'LMS01',
        mac: mac('20'),
        fallback: '169.254.60.18',
        typed: lease(servers.site, '4'),
      },
    },
    vlans: { 1: 'default', 8: 'STAFF', 12: 'ROOM12' },
    ports: {
      ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [String(i + 1), spare()])),
      3: { name: 'Socket 12-03', on: true, vlan: 12 },
      5: { name: 'Socket 12-05', on: true, vlan: 12 },
      13: { name: 'Socket S-07', on: true, vlan: 8 },
      [uplink]: { name: 'Uplink to rt01', on: true, vlan: 1, trunk: [8, 12] },
    },
    routers: {
      rt01: {
        name: 'rt01',
        shut: ['2'], // nothing uses it
        interfaces: [
          {
            name: 'GigabitEthernet0/0.8',
            port: '0',
            vlan: 8,
            ip: '10.20.8.1',
            length: 24,
            mac: mac('F1'),
            relay: [servers.dns],
          },
          {
            name: 'GigabitEthernet0/0.12',
            port: '0',
            vlan: 12,
            ip: '10.20.12.1',
            length: 24,
            mac: mac('F1'),
            relay: [servers.dns],
          },
          {
            name: 'GigabitEthernet0/1',
            port: '1',
            ip: '10.20.255.1',
            length: 30,
            mac: mac('F2'),
          },
        ],
        routes: [
          { to: '10.20.0.0', length: 24, via: '10.20.255.2' },
          { to: '10.20.4.0', length: 24, via: '10.20.255.2' },
        ],
      },
      fw01: {
        name: 'fw01',
        shut: [],
        interfaces: [
          { name: 'Inside', port: '1', ip: '10.20.255.2', length: 30, mac: mac('E1') },
          { name: 'Servers', port: '2', ip: '10.20.0.1', length: 24, mac: mac('E2') },
          { name: 'Web', port: '3', ip: '10.20.4.1', length: 24, mac: mac('E3') },
        ],
        routes: [
          { to: '10.20.8.0', length: 24, via: '10.20.255.1' },
          { to: '10.20.12.0', length: 24, via: '10.20.255.1' },
        ],
      },
    },
    rules: [
      { name: 'Ping', from: [], to: [], service: 'Ping', allow: true, on: true },
      {
        name: 'DNS',
        from: ['10.20.8.0/24', '10.20.12.0/24'],
        to: ['10.20.0.10/32'],
        service: 'DNS',
        allow: true,
        on: true,
      },
      {
        name: 'DHCP',
        // The router passes on the first request, and computers renew by asking the server themselves.
        from: ['10.20.8.0/24', '10.20.12.0/24'],
        to: ['10.20.0.10/32'],
        service: 'DHCP',
        allow: true,
        on: true,
      },
      {
        name: 'Learning site',
        from: ['10.20.8.0/24', '10.20.12.0/24'],
        to: ['10.20.4.32/32'],
        service: 'HTTPS',
        allow: true,
        on: true,
      },
      {
        name: 'From the servers',
        from: ['10.20.0.0/24', '10.20.4.0/24'],
        to: [],
        service: 'Any',
        allow: true,
        on: true,
      },
    ],
    blocked: [],
    scopes: [
      {
        name: 'Staff',
        network: '10.20.8.0',
        length: 24,
        first: '10.20.8.50',
        last: '10.20.8.120',
        gateway: '10.20.8.1',
        dns: servers.dns,
      },
      {
        name: 'Room 12',
        network: '10.20.12.0',
        length: 24,
        first: '10.20.12.5',
        last: '10.20.12.60',
        gateway: '10.20.12.1',
        dns: servers.dns,
      },
    ],
    leases: [
      { ip: '10.20.8.51', name: 'LT-DANA', mac: mac('33') },
      { ip: '10.20.8.64', name: 'LT-PRIYA', mac: mac('40') },
      { ip: '10.20.8.70', name: 'LT-MARCUS', mac: mac('46') },
      { ip: '10.20.12.5', name: 'RM12-TEACH', mac: mac('05') },
      ...Array.from({ length: 10 }, (_, i) => student(i + 1)),
    ],
    records: {
      [site]: servers.site,
      'lms01.centre.test': servers.site,
      'dns01.centre.test': servers.dns,
    },
    met: {},
  };
}

/** The computers people sit at. The rest are in the rack. */
export const desks = ['teach', 'student', 'dana'] as const;
export const hosts = [...desks, 'dns01', 'lms01'] as const;

export function isHost(device: End['device']): device is HostId {
  return (hosts as readonly string[]).includes(device);
}

export function isRouter(device: End['device']): device is RouterId {
  return device === 'rt01' || device === 'fw01';
}

export function isPassive(device: End['device']): device is Passive {
  return device === 'wall' || device === 'patch';
}

export const nic = (host: HostId): End => ({ device: host, port: '1' });

export const names: Record<DeviceId, string> = {
  teach: 'RM12-TEACH',
  student: 'RM12-01',
  dana: 'LT-DANA',
  sw01: 'sw01',
  rt01: 'rt01',
  fw01: 'fw01',
  dns01: 'DNS01',
  lms01: 'LMS01',
};

/** What's printed beside a socket, the way each maker would. */
export function socketName({ device, port }: End): string {
  switch (device) {
    case 'wall':
      return `wall socket ${port}`;
    case 'patch':
      return `patch panel ${port}`;
    case 'sw01':
      return `sw01 Gi1/0/${port}`;
    case 'rt01':
      return `rt01 Gi0/${port}`;
    case 'fw01':
      return `fw01 port ${port}`;
    default:
      return `the network port of ${names[device]}`;
  }
}
