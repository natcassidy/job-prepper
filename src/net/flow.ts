import { address, isIn, networkOf, number } from './address';
import {
  type Cable,
  type DeviceId,
  type End,
  type HostId,
  type Interface,
  isHost,
  isPassive,
  isRouter,
  type Net,
  nic,
  type RouterId,
  type Service,
  type Settings,
  servers,
} from './net';

/**
 * How traffic gets through the network, one hop at a time, the way the real thing does it: lights,
 * then switches and VLANs, then routes there, the firewall's rules, and routes back.
 *
 * - Lights and VLANs: IEEE 802.3 and 802.1Q.
 * - Neighbours: https://www.rfc-editor.org/rfc/rfc826
 * - What a router does, and what it says when it can't: https://www.rfc-editor.org/rfc/rfc1812
 * - The address Windows gives itself: https://www.rfc-editor.org/rfc/rfc3927
 * - Passing on DHCP requests: https://www.rfc-editor.org/rfc/rfc2131
 */

const same = (a: End | null, b: End) => a?.device === b.device && a.port === b.port;

export function cableIn(net: Net, end: End): [id: string, cable: Cable] | undefined {
  return Object.entries(net.cables).find(([, { ends }]) => ends.some((each) => same(each, end)));
}

/** One stretch of cable, in the direction something goes along it. */
export interface Wire {
  cable?: string; // none for the one in the wall
  from: End;
  to: End;
  vlan?: number; // the mark on the frame, on a trunk
}

/** The cables from one socket to the live one at the far end, by way of the wall if need be. */
export function run(net: Net, from: End): Wire[] | undefined {
  const wires: Wire[] = [];
  let at = from;
  for (let i = 0; i < 6; i++) {
    const [id, cable] = cableIn(net, at) ?? [];
    const to = cable?.ends.find((each) => each && !same(each, at));
    if (!id || !to) return undefined;
    wires.push({ cable: id, from: at, to });
    if (!isPassive(to.device)) return wires;
    at = { device: to.device === 'wall' ? 'patch' : 'wall', port: to.port };
    wires.push({ from: to, to: at });
  }
  return undefined;
}

const peer = (net: Net, end: End): End | undefined => run(net, end)?.at(-1)?.to;

const turnedOn = (net: Net, { device, port }: End) =>
  device === 'sw01'
    ? (net.ports[port]?.on ?? false)
    : !isRouter(device) || !net.routers[device].shut.includes(port);

/** Whether the light by a socket is on: a cable with something live at both ends. */
export function lit(net: Net, end: End): boolean {
  const other = peer(net, end);
  return !!other && turnedOn(net, end) && turnedOn(net, other);
}

/** The settings a computer is using now, or none when its cable is out or it gave them back. */
export function using(net: Net, id: HostId): (Settings & { itself?: true }) | undefined {
  if (!lit(net, nic(id))) return undefined;
  const { typed, lease, fallback, released } = net.hosts[id];
  if (released && !typed) return undefined;
  return typed ?? lease ?? { ip: fallback, length: 16, gateway: '', dns: '', itself: true };
}

/** Every address a device has, on a socket that's lit. */
export function interfaces(net: Net, device: DeviceId): Interface[] {
  if (isRouter(device)) {
    return net.routers[device].interfaces.filter(
      ({ port, shut }) => !shut && lit(net, { device, port }),
    );
  }
  if (!isHost(device)) return [];
  const settings = using(net, device);
  if (!settings) return [];
  const { ip, length } = settings;
  return [{ name: 'Ethernet', port: '1', ip, length, mac: net.hosts[device].mac }];
}

/** Something with an address on the same stretch of network, and the switches in between. */
export interface Neighbour {
  device: DeviceId;
  at: Interface;
  through: DeviceId[];
  wires: Wire[];
}

/** Everything that hears a frame sent from here. */
export function hears(net: Net, from: End, vlan: number | undefined): Neighbour[] {
  const met = new Set<string>();
  const follow = (
    end: End,
    tag: number | undefined,
    through: DeviceId[],
    before: Wire[],
  ): Neighbour[] => {
    if (!lit(net, end)) return [];
    const stretch = (run(net, end) ?? []).map((wire) => ({ ...wire, ...(tag && { vlan: tag }) }));
    const wires = [...before, ...stretch];
    const other = stretch.at(-1)?.to;
    if (!other || isPassive(other.device)) return [];
    const { device } = other;
    if (device !== 'sw01') {
      return interfaces(net, device)
        .filter((each) => each.port === other.port && each.vlan === tag)
        .map((at) => ({ device, at, through, wires }));
    }
    const enters = belongs(net, other.port, tag);
    if (enters === undefined || met.has(`${other.port}/${enters}`)) return [];
    met.add(`${other.port}/${enters}`);
    return spread(net, other.port, enters).flatMap(({ port, mark }) =>
      follow({ device: 'sw01', port }, mark, [...through, 'sw01'], wires),
    );
  };
  return follow(from, vlan, [], []);
}

/** Everywhere a broadcast gets to, or only its first stop when nobody is behind that. */
function reach(net: Net, from: End, vlan: number | undefined): Wire[][] {
  const heard = hears(net, from, vlan).map(({ wires }) => wires);
  if (heard.length > 0 || !lit(net, from)) return heard;
  return [(run(net, from) ?? []).map((wire) => ({ ...wire, ...(vlan && { vlan }) }))];
}

/** The VLAN a frame is in once the switch has it. None means that the switch drops it. */
function belongs(net: Net, port: string, tag: number | undefined): number | undefined {
  const { trunk, vlan } = net.ports[port] ?? { vlan: 0 };
  if (trunk) return tag !== undefined && trunk.includes(tag) ? tag : undefined;
  return tag === undefined ? vlan : undefined;
}

/** The other ports a VLAN's frames go out of, and how they're marked there. */
function spread(net: Net, except: string, vlan: number) {
  return Object.entries(net.ports).flatMap(([port, { on, trunk, vlan: own }]) => {
    if (port === except || !on) return [];
    if (trunk) return trunk.includes(vlan) ? [{ port, mark: vlan as number | undefined }] : [];
    return own === vlan ? [{ port, mark: undefined }] : [];
  });
}

export function neighbours(net: Net, device: DeviceId, from: Interface): Neighbour[] {
  return hears(net, { device, port: from.port }, from.vlan).filter(
    // Anyone can hear it, but only someone who thinks they're on the same network answers.
    ({ at }) => isIn(at.ip, from.ip, from.length),
  );
}

export interface Route {
  to: string;
  length: number;
  via?: string; // none for a network it's connected to itself
  out: Interface;
  kind: 'connected' | 'static';
}

/** A device's route table, the most exact match first. */
export function routes(net: Net, device: DeviceId): Route[] {
  const own = interfaces(net, device);
  const connected = own.map(
    (out): Route => ({
      to: networkOf(out.ip, out.length),
      length: out.length,
      out,
      kind: 'connected',
    }),
  );
  const gateway = isHost(device) ? using(net, device)?.gateway : undefined;
  const told = isRouter(device)
    ? net.routers[device].routes
    : gateway
      ? [{ to: '0.0.0.0', length: 0, via: gateway }]
      : [];
  const known = told.flatMap(({ to, length, via }): Route[] => {
    const out = own.find((each) => isIn(via, each.ip, each.length));
    return out ? [{ to, length, via, out, kind: 'static' }] : [];
  });
  return [...connected, ...known].sort((a, b) => b.length - a.length);
}

/** Routes a router was told about and can't use, because the network with their next hop is down. */
export function unused(net: Net, on: RouterId) {
  const own = interfaces(net, on);
  return net.routers[on].routes.filter(
    ({ via }) => !own.some((each) => isIn(via, each.ip, each.length)),
  );
}

export function routeTo(net: Net, device: DeviceId, ip: string): Route | undefined {
  return routes(net, device).find(({ to, length }) => isIn(ip, to, length));
}

export type Outcome =
  | { is: 'arrived' }
  | { is: 'offline' } // its own cable
  | { is: 'no route' }
  | { is: 'no neighbour'; missing: string } // nobody answers at the next address
  | { is: 'blocked'; rule: string }
  | { is: 'loop' };

/** From one device to the next that reads the address. The cards' addresses are new on each one. */
export interface Leg {
  from: DeviceId;
  out: Interface;
  to: DeviceId;
  at: Interface;
  wires: Wire[];
}

/** One way. `hops` are the devices with an address, in order, with the address each was reached at. */
export interface Trip {
  hops: { device: DeviceId; ip: string }[];
  path: DeviceId[]; // the same, with the switches
  met: [DeviceId, string][];
  legs: Leg[];
  asked?: Wire[][]; // everywhere the last question for a neighbour went, when nobody answered
  end: Outcome;
}

const MOST = 30;

export function travel(
  net: Net,
  from: DeviceId,
  to: string,
  service: Service,
  about: { source?: string; reply?: boolean } = {},
): Trip & { source: string } {
  const hops: Trip['hops'] = [];
  const path: DeviceId[] = [from];
  const met: Trip['met'] = [];
  const legs: Leg[] = [];
  let source = about.source ?? '';
  let at = from;
  const done = (end: Outcome) => ({ hops, path, met, legs, end, source });

  for (let hop = 0; hop < MOST; hop++) {
    if (interfaces(net, at).some(({ ip }) => ip === to)) {
      if (at === from) source ||= to;
      return done({ is: 'arrived' });
    }
    if (interfaces(net, at).length === 0) return done({ is: 'offline' });
    const route = routeTo(net, at, to);
    if (!route) return done({ is: 'no route' });
    source ||= route.out.ip;
    if (at === 'fw01' && at !== from && !about.reply) {
      const rule = ruleFor(net, source, to, service);
      if (!rule.allow) return done({ is: 'blocked', rule: rule.name });
    }
    const next = route.via ?? to;
    const found = neighbours(net, at, route.out).find((each) => each.at.ip === next);
    if (!found) {
      return {
        ...done({ is: 'no neighbour', missing: next }),
        asked: reach(net, { device: at, port: route.out.port }, route.out.vlan),
      };
    }
    legs.push({ from: at, out: route.out, to: found.device, at: found.at, wires: found.wires });
    met.push([at, next], [found.device, route.out.ip]);
    path.push(...found.through, found.device);
    hops.push({ device: found.device, ip: next });
    at = found.device;
  }
  return done({ is: 'loop' });
}

/** What a firewall does when nothing on its list fits. */
export const otherwise = 'Everything else';

function ruleFor(net: Net, from: string, to: string, service: Service) {
  const fits = (list: string[], ip: string) =>
    list.length === 0 ||
    list.some((each) => {
      const [network = '', length = '32'] = each.split('/');
      return isIn(ip, network, Number(length));
    });
  return (
    net.rules.find(
      (rule) =>
        rule.on &&
        (rule.service === 'Any' || rule.service === service) &&
        fits(rule.from, from) &&
        fits(rule.to, to),
    ) ?? { name: otherwise, allow: false }
  );
}

/** There and back. */
export interface Asked {
  ok: boolean;
  there: Trip & { source: string };
  back?: Trip;
  refused?: true; // it arrived, and nothing listens there
}

export function ask(net: Net, from: DeviceId, to: string, service: Service, source = ''): Asked {
  const there = travel(net, from, to, service, { source });
  if (there.end.is !== 'arrived') return { ok: false, there };
  const target = there.hops.at(-1)?.device ?? from;
  const back = travel(net, target, there.source, service, { source: to, reply: true });
  const arrived = back.end.is === 'arrived';
  const heard = serves(target, service);
  return {
    ok: arrived && heard,
    there,
    back,
    ...(arrived && !heard && { refused: true as const }),
  };
}

function serves(device: DeviceId, service: Service): boolean {
  if (service === 'Ping') return true;
  if (service === 'HTTPS') return device === 'lms01';
  return device === 'dns01' && (service === 'DNS' || service === 'DHCP');
}

/** Whether what a router on the way says can get back to whoever asked. */
export function hearsFrom(net: Net, from: DeviceId, hop: Trip['hops'][number], source: string) {
  const trip = travel(net, hop.device, source, 'Ping', { source: hop.ip, reply: true });
  const { end, hops } = trip;
  return { ok: end.is === 'arrived' && (hops.at(-1)?.device ?? hop.device) === from, trip };
}

/** How many routers a packet may still pass, as its sender sets it. */
export const ttl = (device: DeviceId) => (device === 'rt01' ? 255 : device === 'fw01' ? 64 : 128);

/** Something that was sent, kept so that it can be watched. */
export interface Sent {
  service: Service;
  to: string;
  asked: Asked;
  ttl?: number; // tracert sets its own
  report?: { trip: Trip & { source: string }; says: string }; // what a router said about it
  silent?: true; // it got there, and the server had nothing to give
}

/** DHCP between a computer and the router: a question to everyone, or what comes back. */
export type Handout = { id: HostId; paths: Wire[][] } & (
  | { handout: 'ask'; by: DeviceId | undefined; had: string | undefined } // who passes it on
  | { handout: 'give'; by: DeviceId; mac: string; ip: string; kept: boolean }
);

export type Moved = Sent | Handout;

/**
 * Keeps what the devices themselves would remember: neighbours, and what the firewall stopped.
 * `log` is where the caller collects what went over the cables.
 */
export function remember(
  net: Net,
  asked: Asked,
  service: Service,
  to: string,
  log?: Moved[],
  more: Partial<Sent> = {},
) {
  const { there, back } = asked;
  log?.push({ service, to, asked, ...more });
  for (const [device, ip] of [...there.met, ...(back?.met ?? [])]) {
    const known = net.met[device] ?? [];
    if (!known.includes(ip)) net.met[device] = [...known, ip];
  }
  if (there.end.is === 'blocked') {
    const entry = { from: there.source, to, service, rule: there.end.rule };
    net.blocked = [entry, ...net.blocked].slice(0, 12);
  }
}

export type Renewed = 'ok' | 'offline' | 'typed' | 'no answer';

/** What `ipconfig /renew` does: it asks the server directly if it can, and everyone if it can't. */
export function renew(net: Net, id: HostId, log?: Moved[]): Renewed {
  const { typed, lease } = net.hosts[id];
  if (typed) return 'typed';
  if (!lit(net, nic(id))) return 'offline';
  if (lease) {
    const asked = ask(net, id, servers.dns, 'DHCP');
    const given = asked.ok && give(net, id, lease.ip);
    remember(net, asked, 'DHCP', servers.dns, log, asked.ok && !given ? { silent: true } : {});
    if (given) return 'ok';
  }
  return discover(net, id, log) ? 'ok' : 'no answer';
}

/** Asks everyone for an address, as a computer does when its cable goes in. A router passes it on. */
function discover(net: Net, id: HostId, log?: Moved[]): boolean {
  const host = net.hosts[id];
  const had = host.lease?.ip;
  delete host.released;
  const heard = hears(net, nic(id), undefined);
  const relays = heard.filter(({ at }) => at.relay);
  const [first] = relays;
  log?.push({
    handout: 'ask',
    id,
    by: first?.device,
    had,
    paths: reach(net, nic(id), undefined),
  });
  for (const { device, at, wires } of relays) {
    for (const server of at.relay ?? []) {
      const asked = ask(net, device, server, 'DHCP', at.ip);
      const ip = asked.ok ? give(net, id, at.ip) : undefined;
      remember(net, asked, 'DHCP', server, log, asked.ok && !ip ? { silent: true } : {});
      if (!ip) continue;
      const back = wires.map((wire) => ({ ...wire, from: wire.to, to: wire.from })).reverse();
      log?.push({
        handout: 'give',
        id,
        by: device,
        mac: at.mac,
        ip,
        kept: ip === had,
        paths: [back],
      });
      return true;
    }
  }
  return false;
}

/** The server picks from the scope for the network that the question came from. */
function give(net: Net, id: HostId, from: string): string | undefined {
  const host = net.hosts[id];
  const scope = net.scopes.find((each) => isIn(from, each.network, each.length));
  const ip = scope && pick(net, id, scope.first, scope.last);
  if (ip) {
    const { length, gateway, dns } = scope;
    host.lease = { ip, length, gateway, dns };
    net.leases = [
      ...net.leases.filter((each) => each.mac !== host.mac || !isIn(each.ip, ip, length)),
      { ip, name: host.name, mac: host.mac },
    ];
  }
  net.leases.sort((a, b) => number(a.ip) - number(b.ip));
  return ip;
}

/** Whether the server itself hears a computer that has an address. No router has to pass that on. */
export const hasServer = (net: Net, id: HostId) => ask(net, id, servers.dns, 'DHCP').ok;

/** Gives the address back. The server only finds out if it can be reached. */
export function release(net: Net, id: HostId, log?: Moved[]): 'ok' | 'offline' | 'typed' | 'none' {
  const host = net.hosts[id];
  if (host.typed) return 'typed';
  if (!lit(net, nic(id))) return 'offline';
  const { lease } = host;
  if (!lease) return 'none';
  const asked = ask(net, id, servers.dns, 'DHCP');
  remember(net, asked, 'DHCP', servers.dns, log);
  if (asked.ok) net.leases = net.leases.filter(({ ip }) => ip !== lease.ip);
  delete host.lease;
  host.released = true;
  return 'ok';
}

/** What the server calls an address that turned out to be in use. */
export const inUse = 'BAD_ADDRESS';

/**
 * The one it had, or the first that's free. A computer first asks whether anybody has the address
 * already. If so it turns it down, and the server puts it on the list as a bad one.
 */
function pick(net: Net, id: HostId, first: string, last: string): string | undefined {
  const { mac } = net.hosts[id];
  const inRange = (ip: string) => number(ip) >= number(first) && number(ip) <= number(last);
  const own = net.leases.find((each) => each.mac === mac && inRange(each.ip));
  if (own) return own.ip;
  for (let at = number(first); at <= number(last); at++) {
    const ip = address(at);
    if (net.leases.some((each) => each.ip === ip)) continue;
    const owner = ownerOf(net, ip);
    if (!owner || owner === id) return ip;
    net.leases = [...net.leases, { ip, name: inUse, mac: '' }];
  }
  return undefined;
}

/**
 * What Windows does when the cable goes in again. With no DHCP server, it keeps an address that's
 * still good for as long as it can reach the way out.
 */
export function reconnect(net: Net, id: HostId) {
  const host = net.hosts[id];
  if (host.typed || !lit(net, nic(id)) || discover(net, id) || !host.lease) return;
  if (!ask(net, id, host.lease.gateway, 'Ping').ok) delete host.lease;
}

export type Lookup =
  | { ip: string; asked?: Asked }
  | { ip?: undefined; why: 'offline' | 'no server' | 'silence' | 'unknown'; asked?: Asked };

export function fullName(name: string): string {
  const tidy = name.toLowerCase().replace(/\.$/, '');
  return tidy.includes('.') ? tidy : `${tidy}.centre.test`;
}

/** Computers that were handed an address are in there by name too. */
export function recordsOf(net: Net): [name: string, ip: string][] {
  const handed = net.leases
    .filter(({ name }) => name !== inUse)
    .map(({ name, ip }): [string, string] => [fullName(name), ip]);
  return [...Object.entries(net.records), ...handed];
}

export function lookUp(net: Net, id: HostId, name: string, server?: string): Lookup {
  const settings = using(net, id);
  if (!settings) return { why: 'offline' };
  const to = server ?? settings.dns;
  if (!to) return { why: 'no server' };
  const asked = ask(net, id, to, 'DNS');
  if (!asked.ok) return { why: 'silence', asked };
  const ip = recordsOf(net).find(([each]) => each === fullName(name))?.[1];
  return ip ? { ip, asked } : { why: 'unknown', asked };
}

/** Whether someone at this computer can use the site: the name, then the page. */
export function opens(net: Net, id: HostId, name: string): boolean {
  const { ip } = lookUp(net, id, name);
  if (!ip) return false;
  const { ok, there } = ask(net, id, ip, 'HTTPS');
  return ok && there.hops.at(-1)?.device === 'lms01';
}

/** Which device has an address, whether or not anything can reach it. */
export function ownerOf(net: Net, ip: string): DeviceId | undefined {
  const all = [...Object.keys(net.hosts), ...Object.keys(net.routers)] as DeviceId[];
  return all.find((device) =>
    isHost(device)
      ? using(net, device)?.ip === ip
      : net.routers[device as RouterId].interfaces.some((each) => each.ip === ip),
  );
}

export interface MacEntry {
  vlan: number;
  mac: string;
  port: string;
}

/** What the switch has learned: which card is behind which port, in which VLAN. */
export function macTable(net: Net): MacEntry[] {
  return Object.entries(net.ports).flatMap(([port, { trunk, vlan }]) => {
    if (!lit(net, { device: 'sw01', port })) return [];
    const real = trunk?.filter((id) => net.vlans[id]); // a trunk can be told to carry all 4094
    return (real ?? [vlan]).flatMap((each) =>
      hears(net, { device: 'sw01', port }, trunk ? each : undefined).map(({ at }) => ({
        vlan: each,
        mac: at.mac,
        port,
      })),
    );
  });
}

export interface ArpEntry {
  ip: string;
  mac: string;
  on: string; // the interface it's behind
}

/** The neighbours it has talked to, for as long as they're still there. */
export function arpTable(net: Net, device: DeviceId): ArpEntry[] {
  const met = net.met[device] ?? [];
  return interfaces(net, device).flatMap((out) =>
    neighbours(net, device, out)
      .filter(({ at }) => met.includes(at.ip))
      .map(({ at }) => ({ ip: at.ip, mac: at.mac, on: out.name })),
  );
}
