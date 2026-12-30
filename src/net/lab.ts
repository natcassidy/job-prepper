import { isAddress, isIn, lastOf, networkOf, number } from './address';
import { type Fault, faults } from './faults';
import {
  ask,
  cableIn,
  fullName,
  interfaces,
  lit,
  lookUp,
  type Moved,
  neighbours,
  opens,
  reconnect,
  remember,
  renew,
  using,
} from './flow';
import { type Box, type Cli, events, type as typeIos } from './ios';
import {
  desks,
  type End,
  type HostId,
  healthy,
  hosts,
  type Net,
  names,
  nic,
  type Settings,
  site,
  socketName,
} from './net';
import { type as typeWindows } from './windows';

/** The network as it stands, and what's on every screen. */
export interface Lab {
  net: Net;
  fault?: Fault; // what's wrong, if anything is
  fixed?: true; // every desk can open the site again
  shown?: true; // they looked at the answer first
  cli: Record<Box, Cli>;
  typed: Partial<Record<HostId | Box, Line[]>>;
  pages: Partial<Record<HostId, Page>>;
  sent: { from: string; all: Moved[] }; // the last things that went over the cables
  said?: string; // why a change in a window wasn't made
}

export interface Line {
  prompt: string;
  command: string;
  text: string;
  note?: string;
  self?: true; // the box wrote this by itself
}

export interface Page {
  address: string;
  is: 'site' | 'warning' | 'error';
  title: string;
  lines: string[];
  code?: string;
}

export type Change =
  | { do: 'unplug'; end: End }
  | { do: 'plug'; cable: string; end: End; side?: 0 | 1 } // which end of it, when both are loose
  | { do: 'settings'; on: HostId; typed: Settings | null } // null is automatic
  | { do: 'add route'; to: string; length: number; via: string } // on fw01
  | { do: 'remove route'; at: number }
  | { do: 'rule'; at: number; on: boolean }
  | { do: 'move rule'; at: number; by: -1 | 1 }
  | { do: 'range'; scope: string; first: string; last: string }
  | { do: 'options'; scope: string; gateway: string; dns: string }
  | { do: 'remove lease'; ip: string }
  | { do: 'record'; name: string; ip: string };

export type Do =
  | Change
  | { do: 'type'; on: HostId | Box; line: string; prompt: string }
  | { do: 'clear'; on: HostId | Box }
  | { do: 'browse'; on: HostId; to: string }
  | { do: 'ask again' } // what Windows does by itself when it has no address
  | { do: 'show' }
  | { do: 'put away' }; // what was said about a change

export function begin(fault?: Fault): Lab {
  const net = healthy();
  fault?.change(net);
  // People have been trying the site, and that leaves traces.
  for (const desk of desks) visit(net, desk, site);
  return {
    net,
    ...(fault && { fault }),
    cli: { sw01: { mode: 'user' }, rt01: { mode: 'user' } },
    typed: {},
    pages: {},
    sent: { from: '', all: [] },
  };
}

/** The computers that the site doesn't open on now. */
export const cutOff = (net: Net) => desks.filter((desk) => !opens(net, desk, site));

export function act(before: Lab, action: Do): Lab {
  const { said: _, ...lab } = before;
  switch (action.do) {
    case 'show':
      return { ...lab, shown: true };
    case 'put away':
      return lab;
    case 'clear':
      return { ...lab, typed: { ...lab.typed, [action.on]: [] } };
  }
  const net = structuredClone(lab.net);
  const log: Moved[] = [];
  const next: Lab = { ...lab, net, cli: { ...lab.cli } };
  if (action.do === 'type') {
    const { on, line, prompt } = action;
    const { text, note } =
      on === 'sw01' || on === 'rt01'
        ? commandBox(next, on, line, log)
        : typeWindows(net, on, line, log);
    write(next, on, { prompt, command: line, text, ...(note && { note }) });
  } else if (action.do === 'browse') {
    next.pages = { ...lab.pages, [action.on]: visit(net, action.on, action.to, log) };
  } else if (action.do === 'ask again') {
    for (const desk of desks) if (using(net, desk)?.itself) renew(net, desk);
  } else {
    const refused = apply(net, action);
    if (refused) return { ...lab, said: refused };
    // What was sent went over cables that have moved now.
    if (action.do === 'plug' || action.do === 'unplug') next.sent = { from: '', all: [] };
  }
  settle(before.net, next);
  if (log.length > 0 && (action.do === 'type' || action.do === 'browse')) {
    next.sent = { from: names[action.on], all: log };
  }
  return next;
}

function commandBox(next: Lab, box: Box, line: string, log: Moved[]) {
  const reply = typeIos(next.net, box, next.cli[box], line, log);
  next.cli[box] = reply.cli;
  return reply;
}

function write(lab: Lab, on: HostId | Box, line: Line) {
  lab.typed = { ...lab.typed, [on]: [...(lab.typed[on] ?? []), line].slice(-60) };
}

/** What follows from a change without anybody asking for it. */
function settle(before: Net, lab: Lab) {
  const { net } = lab;
  // A computer that gets a light asks for an address.
  for (const host of hosts) {
    if (!lit(before, nic(host)) && lit(net, nic(host))) reconnect(net, host);
  }
  for (const box of ['sw01', 'rt01'] as const) {
    const lines = events(before, net, box);
    if (lines.length > 0) {
      write(lab, box, { prompt: '', command: '', text: lines.join('\n'), self: true });
    }
  }
  if (lab.fault && !lab.fixed && cutOff(net).length === 0) lab.fixed = true;
}

/** Makes a change, or says why it can't be made. */
function apply(net: Net, action: Change): string | undefined {
  switch (action.do) {
    case 'unplug': {
      const [, cable] = cableIn(net, action.end) ?? [];
      const at = cable?.ends.findIndex(
        (end) => end?.device === action.end.device && end.port === action.end.port,
      );
      if (!cable || at === undefined) return 'Nothing is plugged in there.';
      cable.ends[at] = null;
      return undefined;
    }
    case 'plug': {
      const cable = net.cables[action.cable];
      const at = action.side ?? cable?.ends.indexOf(null) ?? -1;
      if (!cable || at < 0 || cable.ends[at]) return 'Both ends of that cable are plugged in.';
      if (cableIn(net, action.end)) return 'Something is plugged in there already.';
      cable.ends[at] = action.end;
      return undefined;
    }
    case 'settings':
      return settings(net, action.on, action.typed);
    case 'add route': {
      const { to, length, via } = action;
      const router = net.routers.fw01;
      if (!isAddress(to) || !isAddress(via)) return 'Both have to be addresses, such as 10.20.8.0.';
      if (!Number.isInteger(length) || length < 0 || length > 32) {
        return 'The prefix length has to be a whole number from 0 to 32.';
      }
      if (networkOf(to, length) !== to) {
        return `With a length of ${length}, that network starts at ${networkOf(to, length)}.`;
      }
      if (!router.interfaces.some((each) => isIn(via, each.ip, each.length))) {
        return `fw01 isn’t connected to a network with ${via} in it.`;
      }
      if (router.interfaces.some((each) => each.ip === via)) {
        return `${via} is fw01 itself. The gateway has to be another router.`;
      }
      if (router.routes.some((each) => each.to === to && each.length === length)) {
        return `There’s a route to ${to}/${length} already.`;
      }
      router.routes.push({ to, length, via });
      return undefined;
    }
    case 'remove route':
      net.routers.fw01.routes.splice(action.at, 1);
      return undefined;
    case 'rule': {
      const rule = net.rules[action.at];
      if (rule) rule.on = action.on;
      return undefined;
    }
    case 'move rule': {
      const [rule] = net.rules.splice(action.at, 1);
      if (rule) net.rules.splice(action.at + action.by, 0, rule);
      return undefined;
    }
    case 'range':
      return range(net, action);
    case 'options': {
      const scope = net.scopes.find(({ name }) => name === action.scope);
      if (!isAddress(action.gateway) || !isAddress(action.dns)) return 'Both have to be addresses.';
      Object.assign(scope ?? {}, { gateway: action.gateway, dns: action.dns });
      return undefined;
    }
    case 'remove lease':
      net.leases = net.leases.filter(({ ip }) => ip !== action.ip);
      return undefined;
    case 'record':
      if (!isAddress(action.ip)) return 'That isn’t an address.';
      net.records[action.name] = action.ip;
      return undefined;
  }
}

function range(net: Net, { scope: name, first, last }: Change & { do: 'range' }) {
  const scope = net.scopes.find((each) => each.name === name);
  if (!scope || !isAddress(first) || !isAddress(last)) return 'Both have to be addresses.';
  const both = [first, last];
  if (!both.every((ip) => isIn(ip, scope.network, scope.length))) {
    return `Both have to be in ${scope.network}/${scope.length}.`;
  }
  const kept = [scope.network, lastOf(scope.network, scope.length)];
  if (both.some((ip) => kept.includes(ip))) {
    return `${kept.join(' and ')} are kept for the network itself, so no computer can have them.`;
  }
  if (number(first) > number(last)) return 'The start has to come before the end.';
  Object.assign(scope, { first, last });
  return undefined;
}

function settings(net: Net, on: HostId, typed: Settings | null): string | undefined {
  const host = net.hosts[on];
  if (!typed) {
    delete host.typed;
    reconnect(net, on);
    return undefined;
  }
  const { ip, gateway, dns } = typed;
  if (!isAddress(ip)) return 'The IP address isn’t an address.';
  if (gateway && !isAddress(gateway)) return 'The default gateway isn’t an address.';
  if (dns && !isAddress(dns)) return 'The DNS server isn’t an address.';
  const before = host.typed;
  host.typed = { ...typed };
  delete host.released;
  const [card] = interfaces(net, on);
  if (card && neighbours(net, on, card).some(({ at }) => at.ip === ip)) {
    if (before) host.typed = before;
    else delete host.typed;
    return `Something else on this network has ${ip} already. Windows would find that out and stop using it, so it isn’t kept here.`;
  }
  return undefined;
}

const noInternet = {
  is: 'error' as const,
  title: 'No internet',
  lines: ['Try:', 'Checking the network cables, modem, and router', 'Reconnecting to Wi-Fi'],
};

/** Opens an address in the browser, and leaves the traces that doing so would. */
export function visit(net: Net, on: HostId, typed: string, log?: Moved[]): Page {
  const address = typed
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '');
  const settings = using(net, on);
  if (!settings) return { address, ...noInternet, code: 'ERR_INTERNET_DISCONNECTED' };
  const direct = isAddress(address);
  const found = direct ? { ip: address } : lookUp(net, on, address);
  if ('asked' in found && found.asked) remember(net, found.asked, 'DNS', settings.dns, log);
  const failed = { address, is: 'error' as const, title: 'This site can’t be reached' };
  if (!found.ip) {
    // Chrome then looks up google.com, here and at a public server, and there's no way out to either.
    // So it says the same for a typo as for a DNS server that's gone.
    return { address, ...noInternet, code: 'DNS_PROBE_FINISHED_NO_INTERNET' };
  }
  const asked = ask(net, on, found.ip, 'HTTPS');
  remember(net, asked, 'HTTPS', found.ip, log);
  if (asked.ok) {
    if (fullName(address) === site) {
      return { address, is: 'site', title: 'Learning site', lines: ['Welcome back.'] };
    }
    return {
      address,
      is: 'warning',
      title: 'Your connection is not private',
      lines: [
        `This server could not prove that it is ${address}; its security certificate is from ${site}. This may be caused by a misconfiguration or an attacker intercepting your connection.`,
      ],
      code: 'NET::ERR_CERT_COMMON_NAME_INVALID',
    };
  }
  const { refused, there } = asked;
  if (there.end.is === 'no route' && there.hops.length === 0) {
    return { ...failed, lines: [`${address} is unreachable.`], code: 'ERR_ADDRESS_UNREACHABLE' };
  }
  return {
    ...failed,
    lines: [refused ? `${address} refused to connect.` : `${address} took too long to respond.`],
    code: refused ? 'ERR_CONNECTION_REFUSED' : 'ERR_CONNECTION_TIMED_OUT',
  };
}

/** What works now and would trip somebody up later. */
export function leftOver(net: Net): string[] {
  const usual = healthy();
  const said: string[] = [];
  for (const desk of desks) {
    const own = usual.hosts[desk].lease;
    const now = using(net, desk);
    if (own && now && !isIn(now.ip, own.ip, own.length)) {
      said.push(`${names[desk]} has ${now.ip}, which belongs to another room’s network.`);
    }
    if (net.hosts[desk].typed) {
      said.push(
        `${names[desk]} has its address typed in. Nobody will remember that when the network changes.`,
      );
    }
  }
  for (const [id, { label, ends }] of Object.entries(net.cables)) {
    const moved = usual.cables[id]?.ends.some(
      (home) => home && !ends.some((end) => end?.device === home.device && end.port === home.port),
    );
    const loose = ends.includes(null);
    if (loose) said.push(`Cable ${label} is still hanging loose.`);
    else if (moved) {
      const where = ends.flatMap((end) => (end ? [socketName(end)] : [])).join(' to ');
      said.push(`Cable ${label} now runs from ${where}. Write that down.`);
    }
  }
  const block = net.rules.find((rule) => rule.on && !rule.allow);
  if (block) said.push(`The rule “${block.name}” is still on in fw01.`);
  return said;
}

export type Topic = Fault['topic'];

export const topics: { id: Topic; name: string }[] = [
  { id: 'cables', name: 'Cables' },
  { id: 'switch', name: 'Switch and VLANs' },
  { id: 'addresses', name: 'IP addresses and DHCP' },
  { id: 'routes', name: 'Routing' },
  { id: 'dns', name: 'DNS' },
  { id: 'firewall', name: 'Firewall' },
];

/** Something to break: of this kind if they chose one, and one they haven't had for as long as possible. */
export function pick(
  topic: Topic | undefined,
  been: string[],
  random: () => number = Math.random,
): Fault | undefined {
  const all = faults.filter((each) => !topic || each.topic === topic);
  const times = (fault: Fault) => been.filter((id) => id === fault.id).length;
  const least = Math.min(...all.map(times));
  const fresh = all.filter((each) => times(each) === least && each.id !== been.at(-1));
  const from = fresh.length > 0 ? fresh : all;
  return from[Math.floor(random() * from.length)];
}

export const faultBy = (id: string) => faults.find((each) => each.id === id);
