import { isAddress, isIn, lastOf, mask, networkOf, number } from './address';
import { another, calls, lookAround } from './calls';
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
import { type Test, type, unsent } from './windows';

/** One call on the Network screen, from the first look to the site opening again. */
export interface Play {
  call: string;
  kind?: string; // the call that introduces its fault. The same as `call`, except in “Another call”
  fault?: Fault;
  net: Net;
  cutOff: HostId[]; // the computers the site didn't open on at first. Any of them can end the call
  tests: Test[]; // since the last change, because a change can make any of them untrue
  typed: Partial<Record<HostId, Line[]>>;
  pages: Partial<Record<HostId, WebPage>>;
  pings: Partial<Record<RouterId, Pinged[]>>;
  changed: string[]; // what the learner did, in order
  hints: number;
  says?: { ok: boolean; text: string }; // about the last change
  still?: string; // the site opened, and the call isn't over: why not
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
  | { do: 'heard' } // what was said about the last change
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

export interface Drawn {
  kind: string;
  fault: Fault;
}

/** The fault of a call, in the place that its line on the list describes. */
export function first(call: string): Drawn | undefined {
  const fault = faults[call]?.[0];
  return fault && { kind: call, fault };
}

const any = <T>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];

/** The places where each kind of fault has been found, by title. What was found first is on the list. */
export type Been = Record<string, { places?: string[] }>;

const isNew = (been: Been, kind: string) => (fault: Fault, i: number) =>
  !been[kind]?.places?.includes(fault.title) && !(i === 0 && kind in been);

/** The same kind of fault, in another place than last time. One they haven't had comes first. */
export function elsewhere(kind: string, last?: Fault, been: Been = {}): Drawn | undefined {
  const others = (faults[kind] ?? []).filter((each) => each !== last);
  const places = (faults[kind] ?? []).filter(isNew(been, kind)).filter((each) => each !== last);
  const fault = any(places.length > 0 ? places : others) ?? last;
  return fault && { kind, fault };
}

/** A fault by its title, for a call that was open when the page was loaded again. */
export function drawn(kind: string, title: string): Drawn | undefined {
  const fault = faults[kind]?.find((each) => each.title === title);
  return fault && { kind, fault };
}

/** One of the kinds they've found before, and not the one they've just had. */
export function draw(been: Been, last?: Fault): Drawn | undefined {
  const known = Object.keys(been).filter((kind) => faults[kind]);
  const other = known.filter((kind) => !last || !faults[kind]?.includes(last));
  const fresh = (kind: string) => faults[kind]?.some(isNew(been, kind));
  const best = [other.filter(fresh), known.filter(fresh), other, known];
  const kind = any(best.find((kinds) => kinds.length > 0) ?? []);
  return kind ? elsewhere(kind, last, been) : undefined;
}

export function begin(call: string, drawn = first(call)): Play {
  const net = healthy();
  drawn?.fault.change(net);
  // People have been trying the site before they called, and that leaves traces.
  for (const desk of desks) visit(net, desk);
  const cutOff = desks.filter((desk) => !opens(net, desk, site));
  return {
    call,
    ...drawn,
    net,
    cutOff,
    tests: [],
    typed: {},
    pages: {},
    pings: {},
    changed: [],
    hints: 0,
  };
}

/** The call after this one, for the button at the end. */
export function nextAfter(call: string, done: (id: string) => boolean) {
  const at = calls.findIndex(({ id }) => id === call);
  return [...calls.slice(at + 1), ...calls.slice(0, at)].find(({ id }) => !done(id));
}

export function act(before: Play, action: Do): Play {
  if (action.do === 'hint') return { ...before, hints: Math.min(3, before.hints + 1) };
  if (action.do === 'heard') {
    const { says: _, still: __, ...rest } = before;
    return rest;
  }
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

type Change = Exclude<Do, { do: 'hint' | 'heard' | 'clear' | 'type' | 'browse' | 'ping' }>;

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
    says: { ok: true, text: [result.did, ...waiting(net)].join('. ') },
  };
}

/** A computer that made up its own address keeps it here until it's told to ask. A real one keeps trying. */
function waiting(net: Net): string[] {
  return desks
    .filter((desk) => using(net, desk)?.itself)
    .map(
      (desk) =>
        `${names[desk]} still has the address it made up until it asks again, with ipconfig /renew or its cable out and back in`,
    );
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
      if (!Number.isInteger(length) || length < 0 || length > 32) {
        return { refused: 'The prefix length has to be a whole number from 0 to 32.' };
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
      const both = [first, last];
      if (!both.every((ip) => isIn(ip, scope.network, scope.length))) {
        return { refused: `Both have to be in ${scope.network}/${scope.length}.` };
      }
      const kept = [scope.network, lastOf(scope.network, scope.length)];
      if (both.some((ip) => kept.includes(ip))) {
        return {
          refused: `${kept.join(' and ')} are the first and last of that network. Both are kept for the network itself, so no computer can have them.`,
        };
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
  const was = using(net, on);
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
  const parts = [
    { what: 'address', from: was?.ip, to: ip },
    { what: 'mask', from: was && mask(was.length), to: mask(length) },
    { what: 'gateway', from: was?.gateway, to: gateway },
    { what: 'DNS server', from: was?.dns, to: dns },
  ].filter(({ from = '', to }) => from !== to);
  const says = parts.map(({ what, from, to }) => `${what} ${from || 'none'} to ${to || 'none'}`);
  return {
    did: `${names[on]}: ${says.length > 0 ? `${says.join(', ')}, typed in` : 'the same settings, typed in'}`,
  };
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
      tests: [unsent(on, 'HTTPS')],
    };
  }
  const tests: Test[] = [];
  const found = lookUp(net, on, site);
  const server = settings.dns && ownerOf(net, settings.dns);
  if (!found.asked) tests.push(unsent(on, 'DNS'));
  else {
    remember(net, found.asked, 'DNS', settings.dns);
    const { ok, there } = found.asked;
    if (server) tests.push({ from: on, to: server, asks: 'DNS', ok, path: ok ? there.path : [on] });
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
  if (to && to !== on) {
    tests.push({ from: on, to, asks: 'HTTPS', ok, path: ok ? asked.there.path : [on] });
  }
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
  if (play.closed || !page.ok) return next;
  if (!play.cutOff.includes(on)) {
    // It's no proof from a computer where it worked all along.
    return play.changed.length === 0 || play.cutOff.length === 0
      ? next
      : {
          ...next,
          still: `The site opens on ${names[on]}, and it did at the start as well. To see whether it’s over, open it on a computer where it didn’t.`,
        };
  }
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
  if (there.end.is === 'no route' && there.hops.length === 0) {
    return done('Not sent. There’s no route to that network.', [unsent(on, 'Ping')]);
  }
  const tests: Test[] =
    owner && owner !== on
      ? [{ from: on, to: owner, asks: 'Ping', ok, path: ok ? there.path : [on] }]
      : [];
  const from = there.source ? `, sent from ${there.source}` : '';
  return done(ok ? `Answered${from}` : `No answer${from}`, tests);
}

export type Mark =
  | 'here'
  | 'stuck'
  | 'answered'
  | 'silent'
  | 'partly'
  | 'passed'
  | 'opened' // the site, on a computer that isn't the one testing now
  | 'shut'
  | 'unknown';

const asked = (service: Test['asks']) =>
  service === 'HTTPS' ? '443' : service === 'Ping' ? 'ping' : service.replace('TCP ', '');

/** What the plan shows: how far things got, from wherever the last test was made. */
export function marks({ tests, pages }: Play): {
  from: DeviceId | undefined;
  marks: Partial<Record<DeviceId, Mark>>;
  partly: Partial<Record<DeviceId, string>>; // what it answered, and what it didn't
  live: [DeviceId, DeviceId][];
} {
  const from = tests.at(-1)?.from;
  const mine = tests.filter((test) => test.from === from);
  const latest = new Map(mine.map((test) => [`${test.to} ${test.asks}`, test]));
  const found: Partial<Record<DeviceId, Mark>> = {};
  const partly: Partial<Record<DeviceId, string>> = {};
  const live: [DeviceId, DeviceId][] = [];
  const stopped = [...latest.values()].some(({ ok }) => !ok);
  for (const { path, asks } of latest.values()) {
    for (const [i, device] of path.entries()) {
      const before = path[i - 1];
      if (!before) continue;
      live.push([before, device]);
      found[device] ??= 'passed';
      // One kind can get through a firewall that stops another, so say which did.
      const did = partly[device] ?? 'Passed on ';
      const kind = asked(asks);
      if (stopped && !did.split(/, | on /).includes(kind)) {
        partly[device] = did.endsWith(' ') ? `${did}${kind}` : `${did}, ${kind}`;
      }
    }
  }
  for (const { to } of latest.values()) {
    const about = [...latest.values()].filter((test) => test.to === to);
    const yes = about.find(({ ok }) => ok);
    const no = about.find(({ ok }) => !ok);
    found[to] = !no ? 'answered' : !yes ? 'silent' : 'partly';
    delete partly[to];
    if (yes && no) {
      const words = `${asked(yes.asks)}, not ${asked(no.asks)}`;
      partly[to] = words[0]?.toUpperCase() + words.slice(1);
    }
  }
  if (from) {
    found[from] = mine.at(-1)?.to === from ? 'stuck' : 'here';
    delete partly[from];
  }
  for (const desk of desks) {
    const page = pages[desk];
    if (page) found[desk] ??= page.ok ? 'opened' : 'shut';
  }
  return { from, marks: found, partly, live };
}

/** What works now and would trip somebody up later. */
export function leftOver(net: Net): string[] {
  const usual = healthy();
  const said: string[] = [];
  for (const desk of desks) {
    const own = usual.hosts[desk].lease;
    const now = using(net, desk);
    if (own && now && !isIn(now.ip, own.ip, own.length)) {
      const place = net.scopes.find((each) => isIn(now.ip, each.network, each.length));
      said.push(
        `${names[desk]} has ${now.ip}, which is an address for ${place ? `another network, ${place.name}` : 'another network'}. The site opens there too, and it isn’t where this computer belongs.`,
      );
    }
    const at = net.cables[desk]?.ends[1];
    const home = usual.cables[desk]?.ends[1];
    if (at && home && at.port !== home.port && net.ports[at.port]?.name === 'Spare') {
      said.push(
        `${names[desk]}’s cable is in port ${at.port} of sw01 now, and it belongs in port ${home.port}. That works, as long as somebody writes it down.`,
      );
    }
    if (net.hosts[desk].typed) {
      said.push(
        `${names[desk]} has its address typed in. It works, and nobody will remember it when the network changes.`,
      );
    }
  }
  const block = net.rules.find((rule) => rule.on && !rule.allow);
  if (block) said.push(`The rule “${block.name}” is still on fw01, and still turned on.`);
  for (const router of ['rt01', 'fw01'] as const) {
    const strays = net.routers[router].routes.filter(
      ({ to }) => !usual.routers[router].routes.some((each) => each.to === to),
    );
    for (const { to, length } of strays) {
      said.push(`${router} still has a route to ${to}/${length}, which nothing here uses.`);
    }
  }
  return said;
}

export { another, lookAround };
