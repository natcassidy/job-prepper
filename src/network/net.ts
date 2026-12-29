/**
 * The network of the Network screen, as plain data. Nothing here is output: every table, light and
 * reply is worked out from this in `flow.ts`, so nothing can disagree with anything else.
 *
 * The machines and addresses are the ones in docs/tickets/README.md.
 */

export type HostId = 'teach' | 'student' | 'dana' | 'dns01' | 'lms01';
export type RouterId = 'rt01' | 'fw01';
export type DeviceId = HostId | RouterId | 'sw01';

/** One end of a cable. */
export interface End {
  device: DeviceId;
  port: string;
}

export interface Cable {
  label: string; // what's printed on both of its ends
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
}

/** A connection of a router. With a VLAN, it's one of several that share a port. */
export interface Interface {
  name: string;
  port: string;
  vlan?: number;
  ip: string;
  length: number;
  mac: string;
  relay?: string; // the DHCP server that it passes requests on to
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
}

export interface SwitchPort {
  name: string;
  on: boolean;
  trunk?: number[]; // carries these VLANs, each frame marked with its own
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

export const vlans: Record<number, string> = { 1: 'Default', 8: 'Staff', 12: 'Room 12' };

const servers = { dns: '10.20.0.10', site: '10.20.4.32' };
export const site = 'lms.centre.test';

const lease = (ip: string, network: string): Settings => ({
  ip,
  length: 24,
  gateway: `10.20.${network}.1`,
  dns: servers.dns,
});

const link = (label: string, from: End, to: End): Cable => ({ label, ends: [from, to] });

/** Everything as it should be. A new copy each time, because a call changes it. */
export function healthy(): Net {
  const student = (n: number): Lease => ({
    ip: `10.20.12.${19 + n}`,
    name: `RM12-${String(n).padStart(2, '0')}`,
    mac: mac((0x13 + n).toString(16).toUpperCase()),
  });
  return {
    cables: {
      teach: link('12-03', { device: 'teach', port: '1' }, { device: 'sw01', port: '3' }),
      student: link('12-04', { device: 'student', port: '1' }, { device: 'sw01', port: '4' }),
      dana: link('S-07', { device: 'dana', port: '1' }, { device: 'sw01', port: '6' }),
      up: link('UP-1', { device: 'sw01', port: '8' }, { device: 'rt01', port: '1' }),
      core: link('SR-1', { device: 'rt01', port: '2' }, { device: 'fw01', port: '1' }),
      dns: link('SR-2', { device: 'fw01', port: '2' }, { device: 'dns01', port: '1' }),
      lms: link('SR-3', { device: 'fw01', port: '3' }, { device: 'lms01', port: '1' }),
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
    ports: {
      1: { name: 'Spare', on: false, vlan: 1 },
      2: { name: 'Spare', on: false, vlan: 1 },
      3: { name: 'Room 12, socket 12-03', on: true, vlan: 12 },
      4: { name: 'Room 12, socket 12-04', on: true, vlan: 12 },
      5: { name: 'Spare', on: false, vlan: 1 },
      6: { name: 'Staff room, socket S-07', on: true, vlan: 8 },
      7: { name: 'Spare', on: false, vlan: 1 },
      8: { name: 'To rt01', on: true, vlan: 1, trunk: [8, 12] },
    },
    routers: {
      rt01: {
        name: 'rt01',
        interfaces: [
          {
            name: 'VLAN 8',
            port: '1',
            vlan: 8,
            ip: '10.20.8.1',
            length: 24,
            mac: mac('F1'),
            relay: servers.dns,
          },
          {
            name: 'VLAN 12',
            port: '1',
            vlan: 12,
            ip: '10.20.12.1',
            length: 24,
            mac: mac('F1'),
            relay: servers.dns,
          },
          { name: 'Port 2', port: '2', ip: '10.20.255.1', length: 30, mac: mac('F2') },
        ],
        routes: [
          { to: '10.20.0.0', length: 24, via: '10.20.255.2' },
          { to: '10.20.4.0', length: 24, via: '10.20.255.2' },
        ],
      },
      fw01: {
        name: 'fw01',
        interfaces: [
          { name: 'Port 1', port: '1', ip: '10.20.255.2', length: 30, mac: mac('E1') },
          { name: 'Port 2', port: '2', ip: '10.20.0.1', length: 24, mac: mac('E2') },
          { name: 'Port 3', port: '3', ip: '10.20.4.1', length: 24, mac: mac('E3') },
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

/** The computers people sit at. The rest are in the server room. */
export const desks = ['teach', 'student', 'dana'] as const;

export function isHost(device: DeviceId): device is HostId {
  return device !== 'sw01' && device !== 'rt01' && device !== 'fw01';
}

export function isRouter(device: DeviceId): device is RouterId {
  return device === 'rt01' || device === 'fw01';
}

/** The sockets on each device, in the order they're in. */
export function socketsOf(net: Net, device: DeviceId): string[] {
  if (device === 'sw01') return Object.keys(net.ports);
  if (isHost(device)) return ['1'];
  return [...new Set(net.routers[device].interfaces.map(({ port }) => port))];
}
