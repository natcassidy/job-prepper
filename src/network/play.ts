import { isAddress, isIn, networkOf, number } from './address';
import { calls, lookAround } from './calls';
import { type Fault, faults } from './faults';
import {
  ask,
  cableIn,
  interfaces,
  lookUp,
  neighbours,
  opens,
  ownerOf,
  reconnect,
  remember,
  using,
} from './flow';
import {
  type DeviceId,
  desks,
  type End,
  type HostId,
  healthy,
  isHost,
  type Net,
  type RouterId,
  type Settings,
  site,
  vlans,
} from './net';
import { type Test, type } from './windows';

/** One call on the Network screen, from the first look to the site opening again. */
export interface Play {
  call: string;
  net: Net;
  tests: Test[]; // since the last change, because a change can make any of them untrue
  typed: Partial<Record<HostId, Line[]>>;
  pages: Partial<Record<HostId, WebPage>>;
  pings: Partial<Record<RouterId, Pinged[]>>;
  changed: string[]; // what the learner did, in order
  hints: number;
  says?: { ok: boolean; text: string }; // about the last change
  still?: string; // the caller can work, and somebody else can't
  closed?: true;
}

export interface Line {
  command: string;
  text: string;
  note?: string;
}

export interface WebPage {
  ok: boolean;
  title: string;
  lines: string[];
  code?: string;
}

export interface Pinged {
  to: string;
  says: string;
}

export type Do =
  | { do: 'type'; on: HostId; line: string }
  | { do: 'clear'; on: HostId }
  | { do: 'browse'; on: HostId }
  | { do: 'ping'; on: RouterId; to: string }
  | { do: 'unplug'; end: End }
  | { do: 'plug'; cable: string; end: End }
  | { do: 'port'; port: string; set: { on?: boolean; vlan?: number; trunk?: number[] } }
  | { do: 'settings'; on: HostId; typed: Settings | null } // null is automatic
  | { do: 'add route'; on: RouterId; to: string; length: number; via: string }
  | { do: 'remove route'; on: RouterId; at: number }
  | { do: 'rule'; at: number; on: boolean }
  | { do: 'move rule'; at: number; by: -1 | 1 }
  | { do: 'range'; scope: string; first: string; last: string }
  | { do: 'remove lease'; ip: string }
  | { do: 'record'; name: string; ip: string }
  | { do: 'hint' };

export const names: Record<DeviceId, string> = {
  teach: 'RM12-TEACH',
  student: 'RM12-01',
  dana: 'LT-DANA',
  sw01: 'sw01',
  rt01: 'rt01',
  fw01: 'fw01',
  dns01: 'dns01',
  lms01: 'lms01',
};

export function faultOf(call: string): Fault | undefined {
  return faults.find(({ id }) => id === call);
}

export function begin(call: string): Play {
  const net = healthy();
  faultOf(call)?.change(net);
  // People have been trying the site before they called, and that leaves traces.
  for (const desk of desks) visit(net, desk);
  return { call, net, tests: [], typed: {}, pages: {}, pings: {}, changed: [], hints: 0 };
}

/** The call after this one, for the button at the end. */
export function nextAfter(call: string, done: (id: string) => boolean) {
  const at = calls.findIndex(({ id }) => id === call);
  return [...calls.slice(at + 1), ...calls.slice(0, at)].find(({ id }) => !done(id));
}

export function act(before: Play, action: Do): Play {
  if (action.do === 'hint') return { ...before, hints: Math.min(3, before.hints + 1) };
  if (action.do === 'clear') return { ...before, typed: { ...before.typed, [action.on]: [] } };
  const net = structuredClone(before.net);
  // What was said about the last change has been read once something is tested.
  const { says: _, ...play } = before;
  switch (action.do) {
    case 'type': {
      const { on, line } = action;
      const { tests = [], text, note } = type(net, on, line);
      const typed = { command: line, text, ...(note && { note }) };
      // Asking for a new address can change what everything else would answer.
      const fresh = using(net, on)?.ip !== using(play.net, on)?.ip;
      return {
        ...play,
        net,
        typed: { ...play.typed, [on]: [...(play.typed[on] ?? []), typed] },
        tests: [...(fresh ? [] : play.tests), ...tests],
      };
    }
    case 'browse':
      return browse(play, net, action.on);
    case 'ping':
      return pingFrom(play, net, action.on, action.to);
    default:
      return change(play, net, action);
  }
}

type Change = Exclude<Do, { do: 'hint' | 'clear' | 'type' | 'browse' | 'ping' }>;

function change(play: Play, net: Net, action: Change): Play {
  const result = apply(net, action);
  if ('refused' in result) return { ...play, says: { ok: false, text: result.refused } };
  const { still: _, ...rest } = play;
  return {
    ...rest,
    net,
    tests: [],
    pages: {},
    changed: [...play.changed, result.did],
    says: { ok: true, text: result.did },
  };
}

type Applied = { did: string } | { refused: string };

function apply(net: Net, action: Change): Applied {
  switch (action.do) {
    case 'unplug': {
      const [, cable] = cableIn(net, action.end) ?? [];
      if (!cable) return { refused: 'Nothing is plugged in there.' };
      const at = cable.ends.findIndex(
        (end) => end?.device === action.end.device && end.port === action.end.port,
      );
      cable.ends[at] = null;
      return { did: `Took cable ${cable.label} out of ${socket(action.end)}` };
    }
    case 'plug': {
      const cable = net.cables[action.cable];
      const at = cable?.ends.indexOf(null) ?? -1;
      if (!cable || at < 0) return { refused: 'Both ends of that cable are plugged in.' };
      if (cableIn(net, action.end)) return { refused: 'Something is plugged in there already.' };
      cable.ends[at] = action.end;
      // Every computer that this gives a light asks for its address again.
      for (const end of cable.ends) if (end && isHost(end.device)) reconnect(net, end.device);
      return { did: `Plugged cable ${cable.label} into ${socket(action.end)}` };
    }
    case 'port': {
      const port = net.ports[action.port];
      if (!port) return { refused: 'There’s no such port.' };
      const { on, vlan, trunk } = action.set;
      const where = `sw01, port ${action.port}`;
      if (on !== undefined) {
        port.on = on;
        const [, cable] = cableIn(net, { device: 'sw01', port: action.port }) ?? [];
        for (const end of cable?.ends ?? []) {
          if (on && end && isHost(end.device)) reconnect(net, end.device);
        }
        return { did: `${where}: turned ${on ? 'on' : 'off'}` };
      }
      if (vlan !== undefined) {
        const was = port.vlan;
        port.vlan = vlan;
        return { did: `${where}: from VLAN ${was} to VLAN ${vlan}` };
      }
      if (trunk) {
        const sorted = [...trunk].sort((a, b) => a - b);
        port.trunk = sorted;
        return { did: `${where}: trunk carries ${sayVlans(sorted)}` };
      }
      return { refused: 'Nothing to change.' };
    }
    case 'settings':
      return settings(net, action.on, action.typed);
    case 'add route': {
      const { on, to, length, via } = action;
      const router = net.routers[on];
      if (!isAddress(to) || !isAddress(via)) {
        return { refused: 'Both have to be addresses, such as 10.20.8.0.' };
      }
      if (networkOf(to, length) !== to) {
        return {
          refused: `With a length of ${length}, that network starts at ${networkOf(to, length)}.`,
        };
      }
      if (!router.interfaces.some((each) => isIn(via, each.ip, each.length))) {
        return { refused: `${on} isn’t connected to a network with ${via} in it.` };
      }
      if (router.interfaces.some((each) => each.ip === via)) {
        return { refused: `${via} is ${on} itself. The next hop has to be another router.` };
      }
      if (router.routes.some((each) => each.to === to && each.length === length)) {
        return { refused: `There’s a route to ${to}/${length} already. Remove that one first.` };
      }
      router.routes.push({ to, length, via });
      return { did: `${on}: added a route to ${to}/${length} with next hop ${via}` };
    }
    case 'remove route': {
      const [gone] = net.routers[action.on].routes.splice(action.at, 1);
      return gone
        ? { did: `${action.on}: removed the route to ${gone.to}/${gone.length}` }
        : { refused: 'That route has gone.' };
    }
    case 'rule': {
      const rule = net.rules[action.at];
      if (!rule) return { refused: 'That rule has gone.' };
      rule.on = action.on;
      return { did: `fw01: turned the rule “${rule.name}” ${action.on ? 'on' : 'off'}` };
    }
    case 'move rule': {
      const [rule] = net.rules.splice(action.at, 1);
      if (!rule) return { refused: 'That rule has gone.' };
      net.rules.splice(action.at + action.by, 0, rule);
      return { did: `fw01: moved the rule “${rule.name}” ${action.by < 0 ? 'up' : 'down'}` };
    }
    case 'range': {
      const scope = net.scopes.find(({ name }) => name === action.scope);
      const { first, last } = action;
      if (!scope) return { refused: 'That scope has gone.' };
      if (!isAddress(first) || !isAddress(last)) return { refused: 'Both have to be addresses.' };
      const inside = (ip: string) =>
        isIn(ip, scope.network, scope.length) && ip !== scope.network && !ip.endsWith('.255');
      if (!inside(first) || !inside(last)) {
        return { refused: `Both have to be in ${scope.network}/${scope.length}.` };
      }
      if (number(first) > number(last))
        return { refused: 'The first has to come before the last.' };
      if (number(scope.gateway) >= number(first) && number(scope.gateway) <= number(last)) {
        return { refused: `That range has ${scope.gateway} in it, which is the gateway’s own.` };
      }
      Object.assign(scope, { first, last });
      return { did: `dns01: the scope ${scope.name} is ${first} to ${last}` };
    }
    case 'remove lease': {
      const gone = net.leases.find(({ ip }) => ip === action.ip);
      if (!gone) return { refused: 'That lease has gone.' };
      net.leases = net.leases.filter((each) => each !== gone);
      return { did: `dns01: removed the lease for ${gone.name}, ${gone.ip}` };
    }
    case 'record': {
      if (!isAddress(action.ip)) return { refused: 'That isn’t an address.' };
      net.records[action.name] = action.ip;
      return { did: `dns01: ${action.name} points to ${action.ip}` };
    }
  }
}

function settings(net: Net, on: HostId, typed: Settings | null): Applied {
  const host = net.hosts[on];
  if (!typed) {
    delete host.typed;
    reconnect(net, on);
    return { did: `${names[on]}: set to get its address automatically` };
  }
  const { ip, length, gateway, dns } = typed;
  if (!isAddress(ip)) return { refused: 'The IP address isn’t an address.' };
  if (gateway && !isAddress(gateway)) return { refused: 'The gateway isn’t an address.' };
  if (dns && !isAddress(dns)) return { refused: 'The DNS server isn’t an address.' };
  const before = host.typed;
  host.typed = { ip, length, gateway, dns };
  const [card] = interfaces(net, on);
  if (card && neighbours(net, on, card).some(({ at }) => at.ip === ip)) {
    if (before) host.typed = before;
    else delete host.typed;
    return { refused: `Something else on this network has ${ip} already.` };
  }
  return { did: `${names[on]}: address ${ip}, gateway ${gateway || 'none'}, typed in` };
}

const socket = ({ device, port }: End) =>
  isHost(device) ? names[device] : `${names[device]}, port ${port}`;

export function sayVlans(list: number[]): string {
  if (list.length === 0) return 'no VLANs';
  return `${list.length === 1 ? 'VLAN' : 'VLANs'} ${list.join(' and ')}`;
}

export const vlanNames = Object.entries(vlans).map(([id, name]) => ({ id: Number(id), name }));

const noInternet = {
  title: 'No internet',
  lines: [
    'Try:',
    'Checking the network cables, modem, and router',
    'Reconnecting to Wi-Fi',
    'Running Windows Network Diagnostics',
  ],
};

/** Opens the site, and leaves the traces that doing so would. */
function visit(net: Net, on: HostId): { page: WebPage; tests: Test[] } {
  const settings = using(net, on);
  if (!settings) {
    return {
      page: {
        ok: false,
        ...noInternet,
        code: 'ERR_INTERNET_DISCONNECTED',
      },
      tests: [],
    };
  }
  const tests: Test[] = [];
  const found = lookUp(net, on, site);
  const server = settings.dns && ownerOf(net, settings.dns);
  if (found.asked) {
    remember(net, found.asked, 'DNS', settings.dns);
    const { ok, there } = found.asked;
    if (server) tests.push({ from: on, to: server, ok, path: ok ? there.path : [on] });
  }
  const failed = { ok: false, title: 'This site can’t be reached' };
  if (!found.ip) {
    return {
      // The browser then tries a public DNS server itself, and there's no way out to one here.
      page: { ok: false, ...noInternet, code: 'DNS_PROBE_FINISHED_NO_INTERNET' },
      tests,
    };
  }
  const asked = ask(net, on, found.ip, 'HTTPS');
  remember(net, asked, 'HTTPS', found.ip);
  const ok = opens(net, on, site);
  const to = ownerOf(net, found.ip);
  if (to && to !== on) tests.push({ from: on, to, ok, path: ok ? asked.there.path : [on] });
  if (ok) {
    const page = { ok, title: 'Learning site', lines: ['The page opens. Welcome back.'] };
    return { page, tests };
  }
  const refused = asked.refused;
  return {
    page: {
      ...failed,
      lines: [refused ? `${site} refused to connect.` : `${site} took too long to respond.`],
      code: refused ? 'ERR_CONNECTION_REFUSED' : 'ERR_CONNECTION_TIMED_OUT',
    },
    tests,
  };
}

function browse(play: Play, net: Net, on: HostId): Play {
  const { page, tests } = visit(net, on);
  const { still: _, ...rest } = play;
  const next: Play = {
    ...rest,
    net,
    pages: { ...play.pages, [on]: page },
    tests: [...play.tests, ...tests],
  };
  const fault = faultOf(play.call);
  if (!fault || play.closed || !page.ok || on !== fault.at) return next;
  const out = desks.filter((desk) => !opens(net, desk, site)).map((desk) => names[desk]);
  if (out.length === 0) return { ...next, closed: true };
  return {
    ...next,
    still: `The site opens on ${names[on]}, and not on ${out.join(' or ')}. Everyone has to be able to work before this is over.`,
  };
}

/** Routers have a page for this. Each maker words the result its own way, so ours is plain. */
function pingFrom(play: Play, net: Net, on: RouterId, to: string): Play {
  const done = (says: string, tests: Test[] = []): Play => ({
    ...play,
    net,
    pings: { ...play.pings, [on]: [{ to, says }, ...(play.pings[on] ?? [])].slice(0, 6) },
    tests: [...play.tests, ...tests],
  });
  if (!isAddress(to)) return done('That isn’t an address. This page doesn’t look up names.');
  const asked = ask(net, on, to, 'Ping');
  remember(net, asked, 'Ping', to);
  const { ok, there } = asked;
  const owner = ownerOf(net, to);
  const tests: Test[] =
    owner && owner !== on ? [{ from: on, to: owner, ok, path: ok ? there.path : [on] }] : [];
  if (there.end.is === 'no route' && there.hops.length === 0) {
    return done('Not sent. There’s no route to that network.', tests);
  }
  const from = there.source ? `, sent from ${there.source}` : '';
  return done(ok ? `Answered${from}` : `No answer${from}`, tests);
}

export type Mark = 'here' | 'answered' | 'silent' | 'passed' | 'unknown';

/** What the plan shows: how far things got, from wherever the last test was made. */
export function marks({ tests }: Play): {
  from: DeviceId | undefined;
  marks: Partial<Record<DeviceId, Mark>>;
  live: [DeviceId, DeviceId][];
} {
  const from = tests.at(-1)?.from;
  const mine = tests.filter((test) => test.from === from);
  const latest = new Map(mine.map((test) => [test.to, test]));
  const found: Partial<Record<DeviceId, Mark>> = {};
  const live: [DeviceId, DeviceId][] = [];
  for (const { path } of latest.values()) {
    for (const [i, device] of path.entries()) {
      const before = path[i - 1];
      if (!before) continue;
      live.push([before, device]);
      found[device] ??= 'passed';
    }
  }
  for (const { to, ok } of latest.values()) found[to] = ok ? 'answered' : 'silent';
  if (from) found[from] = 'here';
  return { from, marks: found, live };
}

/** What works now and would trip somebody up later. */
export function leftOver(net: Net): string[] {
  const usual = healthy();
  const said: string[] = [];
  for (const desk of desks) {
    if (net.hosts[desk].typed) {
      said.push(
        `${names[desk]} has its address typed in. It works, and nobody will remember it when the network changes.`,
      );
    }
  }
  const block = net.rules.find((rule) => rule.on && !rule.allow);
  if (block) said.push(`The rule “${block.name}” is still on fw01, and still turned on.`);
  const strays = net.routers.fw01.routes.filter(
    ({ to }) => !usual.routers.fw01.routes.some((each) => each.to === to),
  );
  for (const { to, length } of strays) {
    said.push(`fw01 still has a route to ${to}/${length}, which nothing here uses.`);
  }
  return said;
}

export { lookAround };
