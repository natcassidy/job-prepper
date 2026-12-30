import { isAddress, lastOf, mask, networkOf, number } from './address';
import {
  type Asked,
  arpTable,
  ask,
  fullName,
  hasServer,
  hearsFrom,
  type Lookup,
  lit,
  lookUp,
  type Moved,
  type Outcome,
  release,
  remember,
  renew,
  routes,
  type Sent,
  ttl,
  using,
} from './flow';
import { type DeviceId, type HostId, type Net, nic, type Service } from './net';
import { bind, type Param } from './powershell/bind';
import { notRecognized } from './powershell/errors';
import { list } from './powershell/format';
import { parse } from './powershell/parse';
import { real } from './powershell/real';

export interface Printed {
  text: string;
  note?: string; // one line from us, never from the machine
}

/** `net` is a copy that the command may change: asking for something leaves traces. */
interface Call {
  net: Net;
  on: HostId;
  words: string[];
  line: string;
  get: (param: string) => string | undefined;
  log: Moved[]; // what it sends goes in here
}

interface Command {
  name: string;
  aliases?: string[];
  summary: string; // for `help`
  example: string;
  source: string; // where its syntax and output are documented
  params?: Param[]; // leave out for old programs such as ping, which read their words themselves
  run: (call: Call) => Printed;
}

const docs = 'https://learn.microsoft.com/windows-server/administration/windows-commands';
const setting = (label: string, value: string) => `   ${label} : ${value}`;
const failed = 'PING: transmit failed. General failure.';

/** Windows makes one of these up. It isn't the trouble, only a sign of it. */
const madeUp =
  '169.254 is an address that Windows makes up when it asks for one and gets no answer.';

const commands: Command[] = [
  {
    name: 'ipconfig',
    summary: 'See its address. Also /all, /release and /renew',
    example: 'ipconfig /all',
    source: `${docs}/ipconfig`,
    run: ({ net, on, words, log }) => {
      const option = words[0]?.toLowerCase().replace(/^-/, '/');
      const head = ['', 'Windows IP Configuration', ''];
      if (option === '/renew' || option === '/release') {
        const direct = !net.hosts[on].lease || hasServer(net, on);
        const done = option === '/renew' ? renew(net, on, log) : release(net, on, log);
        if (done === 'ok') {
          return {
            text: [...head, ...brief(net, on)].join('\n'),
            ...(option === '/renew' &&
              !direct && {
                note: 'With an address, a real one first asks the server directly. When that gets no answer, /release and then /renew is the surer way.',
              }),
          };
        }
        const why = {
          offline: 'No operation can be performed on Ethernet while it has its media disconnected.',
          typed:
            'The operation failed as no adapter is in the state permissible for this operation.',
          none: 'An error occurred while releasing interface Ethernet : An address has not yet been associated with the network endpoint.',
          'no answer':
            'An error occurred while renewing interface Ethernet : unable to contact your DHCP server. Request has timed out.',
        }[done];
        return { text: [...head, why].join('\n') };
      }
      const auto = using(net, on)?.itself;
      if (option === '/all') {
        const without = 'We’ve left out the IPv6 lines, and when a lease began and runs out.';
        return {
          text: [...head, ...everything(net, on)].join('\n'),
          note: auto ? `${madeUp} ${without}` : without,
        };
      }
      if (option === '/flushdns') {
        return { text: [...head, 'Successfully flushed the DNS Resolver Cache.'].join('\n') };
      }
      if (option)
        return { text: '', note: 'This console knows /all, /release, /renew and /flushdns.' };
      return {
        text: [...head, ...brief(net, on)].join('\n'),
        ...(auto && { note: madeUp }),
      };
    },
  },
  {
    name: 'ping',
    summary: 'See whether an address replies at all',
    example: 'ping 10.20.12.1',
    source: `${docs}/ping`,
    run: ({ net, on, words, log }) => {
      const found = target(
        net,
        on,
        words,
        log,
        'This one takes only a name or an address, and always sends four.',
        (name) => `Ping request could not find host ${name}. Please check the name and try again.`,
      );
      if ('text' in found) return found;
      const { name, ip } = found;
      const { reply, ok, received } = pingOnce(net, on, ip, log);
      return {
        text: [
          '',
          `Pinging ${name === ip ? ip : `${name} [${ip}]`} with 32 bytes of data:`,
          ...[reply, reply, reply, reply],
          '',
          `Ping statistics for ${ip}:`,
          received
            ? '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),'
            : '    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),',
          ...(ok ? ['Approximate round trip times in milli-seconds:', times(reply)] : []),
        ].join('\n'),
        ...(received &&
          !ok && {
            note: 'Windows counts any reply as received, even one that says it can’t be reached. Go by the replies, not the total.',
          }),
      };
    },
  },
  {
    name: 'tracert',
    summary: 'See each router on the way, and where the replies stop',
    example: 'tracert 10.20.4.32',
    source: `${docs}/tracert`,
    run: ({ net, on, words, log }) => {
      const found = target(
        net,
        on,
        words.filter((word) => !/^[-/]d$/i.test(word)), // it never shows names
        log,
        'This one takes only a name or an address.',
        (name) => `Unable to resolve target system name ${name}.`,
      );
      if ('text' in found) return found;
      return trace(net, on, found, log);
    },
  },
  {
    name: 'arp',
    summary: 'See the neighbours it has found, by MAC address',
    example: 'arp -a',
    source: `${docs}/arp`,
    run: ({ net, on, words }) => {
      if (!/^[-/][ag]$/i.test(words[0] ?? '')) {
        return { text: '', note: 'This console knows arp -a.' };
      }
      const settings = using(net, on);
      if (!settings) return { text: 'No ARP Entries Found.' };
      const row = (ip: string, mac: string, type: string) =>
        `  ${ip.padEnd(22)}${mac.toLowerCase().padEnd(22)}${type}`;
      const all = lastOf(settings.ip, settings.length);
      return {
        text: [
          '',
          `Interface: ${settings.ip} --- 0x6`,
          '  Internet Address      Physical Address      Type',
          ...arpTable(net, on)
            .sort((a, b) => number(a.ip) - number(b.ip))
            .map(({ ip, mac }) => row(ip, mac, 'dynamic')),
          row(all, 'ff-ff-ff-ff-ff-ff', 'static'),
          row('224.0.0.22', '01-00-5e-00-00-16', 'static'),
        ].join('\n'),
      };
    },
  },
  {
    name: 'route',
    summary: 'See this computer’s own route table',
    example: 'route print',
    source: `${docs}/route_ws2008`,
    run: ({ net, on, words }) =>
      words[0]?.toLowerCase() === 'print'
        ? {
            text: routeTable(net, on),
            note: 'This is the IPv4 half. A real one goes on with IPv6. On-link means that it’s right here, with no router in between.',
          }
        : { text: '', note: 'This console knows route print.' },
  },
  {
    name: 'nslookup',
    summary: 'Ask the DNS server for the address behind a name',
    example: 'nslookup lms.centre.test',
    source: `${docs}/nslookup`,
    run: ({ net, on, words, log }) => {
      if (words.some((word) => word.startsWith('-'))) {
        return {
          text: '',
          note: 'This one has no options. It takes a name, and a server after it.',
        };
      }
      const [name, server] = words;
      if (!name) {
        return { text: '', note: 'Give it a name to look up. Its own prompt isn’t part of this.' };
      }
      if (server && !isAddress(server)) {
        return { text: '', note: 'Give the server by its address here.' };
      }
      const found = lookUp(net, on, name, server);
      const asked = server ?? using(net, on)?.dns ?? '';
      if (!asked || ('why' in found && (found.why === 'offline' || found.why === 'no server'))) {
        return {
          text: '',
          note: 'This computer has no DNS server to ask. ipconfig shows what it has.',
        };
      }
      looked(net, found, asked, log);
      if ('why' in found && found.why === 'silence') {
        const wait = ['DNS request timed out.', '    timeout was 2 seconds.'];
        return {
          text: [
            ...wait,
            'Server:  UnKnown',
            `Address:  ${asked}`,
            '',
            ...[...wait, ...wait, ...wait, ...wait],
            '*** Request to UnKnown timed-out',
          ].join('\n'),
        };
      }
      if (!found.ip && !fullName(name).endsWith('.centre.test')) {
        return {
          text: '',
          note: 'This network isn’t connected to the internet, so dns01 can only answer for names in centre.test.',
        };
      }
      return {
        text: [
          'Server:  UnKnown',
          `Address:  ${asked}`,
          '',
          ...(found.ip
            ? [`Name:    ${fullName(name)}`, `Address:  ${found.ip}`]
            : [`*** UnKnown can't find ${name}: Non-existent domain`]),
        ].join('\n'),
      };
    },
  },
  {
    name: 'Test-NetConnection',
    aliases: ['tnc'],
    summary: 'See whether something answers on a port',
    example: 'Test-NetConnection 10.20.4.32 -Port 443',
    source: 'https://learn.microsoft.com/powershell/module/nettcpip/test-netconnection',
    params: [
      { name: 'ComputerName', position: 0, aliases: ['RemoteAddress', 'cn'] },
      { name: 'CommonTCPPort', position: 1 },
      { name: 'Port', aliases: ['RemotePort'] },
      { name: 'InformationLevel' }, // real, and it changes nothing here
    ],
    run: ({ net, on, get, log }) => {
      const name = get('ComputerName');
      if (!name) return { text: '', note: 'Say what to test, by name or address.' };
      const settings = using(net, on);
      const found = isAddress(name) ? { ip: name } : lookUp(net, on, name);
      if (!isAddress(name)) looked(net, found, settings?.dns ?? '', log);
      if (!found.ip) {
        const nothing = { InterfaceAlias: '', SourceAddress: '', PingSucceeded: 'False' };
        return {
          text: `WARNING: Name resolution of ${name} failed\n${list([{ ComputerName: name, RemoteAddress: '', ...nothing }])}`,
        };
      }
      const { ip } = found;
      // It only pings when the port gave no answer, or when there's no port.
      const pinging: Moved[] = [];
      const ping = pingOnce(net, on, ip, pinging);
      if (ping.reply === failed) {
        return {
          text: '',
          note: 'This computer has no way to send that at all. ipconfig shows why.',
        };
      }
      const port = Number(get('Port') ?? common[get('CommonTCPPort')?.toUpperCase() ?? ''] ?? 0);
      const way = {
        InterfaceAlias: settings ? 'Ethernet' : '',
        SourceAddress: settings?.ip ?? '',
      };
      const pinged = {
        PingSucceeded: ping.ok ? 'True' : 'False',
        'PingReplyDetails (RTT)': `${/=(\d+)ms/.exec(ping.reply)?.[1] ?? 0} ms`,
      };
      const quiet = `WARNING: Ping to ${ip} failed with status: ${ping.status}\n`;
      if (!port) {
        log.push(...pinging);
        return {
          text: `${ping.ok ? '' : quiet}${list([{ ComputerName: name, RemoteAddress: ip, ...way, ...pinged }])}`,
        };
      }
      const service: Service = port === 443 ? 'HTTPS' : port === 53 ? 'DNS' : `TCP ${port}`;
      const asked = ask(net, on, ip, service);
      remember(net, asked, service, ip, log);
      if (!asked.ok) log.push(...pinging);
      const warning = `WARNING: TCP connect to (${ip} : ${port}) failed\n${ping.ok ? '' : quiet}`;
      return {
        text: `${asked.ok ? '' : warning}${list([
          {
            ComputerName: name,
            RemoteAddress: ip,
            RemotePort: String(port),
            ...way,
            ...(!asked.ok && pinged),
            TcpTestSucceeded: asked.ok ? 'True' : 'False',
          },
        ])}`,
      };
    },
  },
  {
    name: 'hostname',
    summary: 'See which computer you’re on',
    example: 'hostname',
    source: `${docs}/hostname`,
    run: ({ net, on }) => ({ text: net.hosts[on].name }),
  },
  {
    name: 'help',
    aliases: ['Get-Help', 'man'],
    summary: 'List the commands that work here',
    example: 'help ping',
    source: 'https://learn.microsoft.com/powershell/module/microsoft.powershell.core/get-help',
    run: ({ words }) => {
      const topic = words[0] ? find(words[0]) : undefined;
      if (topic) {
        return { text: `\n${topic.name}\n    ${topic.summary}.\n\n    ${topic.example}` };
      }
      const wide = Math.max(...commands.map(({ name }) => name.length));
      return {
        text: ['', ...commands.map((each) => `${each.name.padEnd(wide)}  ${each.summary}`)].join(
          '\n',
        ),
        note: 'Type help and a name to see an example.',
      };
    },
  },
];

const common: Record<string, number> = { HTTP: 80, RDP: 3389, SMB: 445, WINRM: 5985 };

export const commandNames = commands.map(({ name }) => name).sort((a, b) => a.localeCompare(b));

function find(typed: string): Command | undefined {
  const want = typed.toLowerCase().replace(/\.exe$/, '');
  return commands.find(({ name, aliases = [] }) =>
    [name, ...aliases].some((each) => each.toLowerCase() === want),
  );
}

/** The line with its last word finished, when only one thing fits: a command, or one of its options. */
export function complete(line: string): string {
  const begun = /\S+$/.exec(line)?.[0] ?? '';
  const before = line.slice(0, line.length - begun.length);
  const [first] = before.trim().split(/\s+/);
  const all =
    !first || first.toLowerCase() === 'help'
      ? commandNames
      : (find(first)?.params ?? []).map(({ name }) => `-${name}`);
  const fits = begun
    ? all.filter((each) => each.toLowerCase().startsWith(begun.toLowerCase()))
    : [];
  return fits.length === 1 ? `${before}${fits[0]}` : line;
}

/** Types one line on one computer. */
export function type(net: Net, on: HostId, typed: string, log: Moved[] = []): Printed {
  const { line, stages } = parse(typed);
  const [first, ...pipes] = stages;
  if (!first) return { text: '' };
  const command = find(first.name);
  if (!command) {
    // Never call a real command unknown. That would teach something false.
    if (real.has(first.name.toLowerCase().replace(/\.exe$/, ''))) {
      return {
        text: '',
        note: `${first.name} is a real command, but this console doesn’t have it. Type help for what works here.`,
      };
    }
    const [, name = '', option = ''] = /^([\w-]+)(\/\w+)$/.exec(first.name) ?? [];
    return {
      text: notRecognized(first.name, line),
      note: find(name)
        ? `PowerShell needs a space before the option: ${name} ${option}`
        : 'This console knows only some commands. Type help to list them.',
    };
  }
  if (pipes.length > 0) return { text: '', note: 'This console runs one command at a time.' };

  let bound = new Map<string, string[]>();
  if (command.params) {
    const { name, params } = command;
    const result = bind(first, { name, errorId: name, params });
    if ('error' in result) return { text: result.error };
    bound = result.bound;
  }
  return command.run({
    net,
    on,
    line,
    words: first.words.map((word) => word.list.join(',')),
    get: (param) => bound.get(param)?.[0],
    log,
  });
}

/** What a name or an address on the line points to, or what Windows says when it points nowhere. */
function target(
  net: Net,
  on: HostId,
  words: string[],
  log: Moved[],
  usage: string, // what to say about an option
  unknown: (name: string) => string,
): Printed | { name: string; ip: string } {
  // An option can have a value after it, and that isn't the target.
  if (words.some((word) => /^[-/]/.test(word))) return { text: '', note: usage };
  const [name] = words;
  if (!name) return { text: '', note: 'Give it a name or an address.' };
  if (isAddress(name)) return { name, ip: name };
  const found = lookUp(net, on, name);
  looked(net, found, using(net, on)?.dns ?? '', log);
  return found.ip ? { name: fullName(name), ip: found.ip } : { text: unknown(name) };
}

/** Looking a name up sends something too. */
function looked(net: Net, { asked }: Lookup, server: string, log: Moved[]) {
  if (asked) remember(net, asked, 'DNS', server, log);
}

interface Pinged {
  reply: string;
  ok: boolean;
  received: boolean; // Windows counts any answer, even one that says it can't be reached
  status: string; // what PowerShell calls it
}

/**
 * One ping, and what Windows prints for it. A router that can't pass something on says so, if it
 * knows the way back.
 */
function pingOnce(net: Net, on: HostId, ip: string, log: Moved[]): Pinged {
  if (ip.startsWith('127.')) {
    const reply = `Reply from ${ip}: bytes=32 time<1ms TTL=128`;
    return { reply, ok: true, received: true, status: 'Success' };
  }
  const asked = ask(net, on, ip, 'Ping');
  remember(net, asked, 'Ping', ip, log);
  const { there, back } = asked;
  if (asked.ok) {
    // Windows starts at 128, IOS at 255 and most firewalls at 64. Each router on the way takes off one.
    const start = ttl(there.hops.at(-1)?.device ?? on);
    const passed = Math.max(0, (back?.hops.length ?? 0) - 1);
    const time = passed === 0 ? '<1' : '=1';
    return {
      reply: `Reply from ${ip}: bytes=32 time${time}ms TTL=${start - passed}`,
      ok: true,
      received: true,
      status: 'Success',
    };
  }
  const silence: Pinged = {
    reply: 'Request timed out.',
    ok: false,
    received: false,
    status: 'TimedOut',
  };
  const { end, hops, source } = there;
  if (end.is === 'offline' || (end.is === 'no route' && hops.length === 0)) {
    return { ...silence, reply: failed };
  }
  const last = hops.at(-1);
  if (end.is === 'no neighbour' && !last) {
    return {
      ...silence,
      reply: `Reply from ${source}: Destination host unreachable.`,
      received: true,
      status: 'DestinationHostUnreachable',
    };
  }
  const what = unreachable(end, last?.device);
  if (last && (what || end.is === 'loop')) {
    const { ok, trip } = hearsFrom(net, on, last, source);
    const sent = log.at(-1);
    if (what && sent && 'asked' in sent) {
      sent.report = { trip, says: `Destination ${what} unreachable` };
    }
    if (!ok) return silence;
    const says = what ? `Destination ${what} unreachable.` : 'TTL expired in transit.';
    return {
      ...silence,
      reply: `Reply from ${last.ip}: ${says}`,
      received: true,
      status:
        what === 'net'
          ? 'DestinationNetworkUnreachable'
          : what
            ? 'DestinationHostUnreachable'
            : 'TtlExpired',
    };
  }
  return silence;
}

/**
 * What a router says when it can't pass something on. The standard (RFC 1812) has “net” for no route
 * and “host” for nobody at the address. Cisco says “host” for no route, and is silent about the rest.
 */
function unreachable(end: Outcome, by: DeviceId | undefined): 'net' | 'host' | undefined {
  if (end.is === 'no route') return by === 'rt01' ? 'host' : 'net';
  return end.is === 'no neighbour' && by !== 'rt01' ? 'host' : undefined;
}

function times(reply: string): string {
  const ms = /=(\d+)ms/.exec(reply)?.[1] ?? '0';
  return `    Minimum = ${ms}ms, Maximum = ${ms}ms, Average = ${ms}ms`;
}

/** More rows of stars would say nothing new. */
const STARS = 3;

function trace(
  net: Net,
  on: HostId,
  { name, ip }: { name: string; ip: string },
  log: Moved[],
): Printed {
  const head =
    name === ip
      ? ['', `Tracing route to ${ip} over a maximum of 30 hops`, '']
      : ['', `Tracing route to ${name} [${ip}]`, 'over a maximum of 30 hops:', ''];
  const row = (n: number, text: string) => `${String(n).padStart(3)}  ${text}`;
  const asked = ask(net, on, ip, 'Ping');
  remember(net, asked, 'Ping', ip);
  const { there } = asked;
  const { end, hops, source } = there;
  log.push(...probes(net, on, ip, asked));
  if (end.is === 'offline' || (end.is === 'no route' && hops.length === 0)) {
    return { text: [...head, row(1, 'General failure.'), '', 'Trace complete.'].join('\n') };
  }
  if (hops.length === 0 && end.is === 'no neighbour') {
    const self = `${net.hosts[on].name} [${source}]  reports: Destination host unreachable.`;
    return { text: [...head, row(1, self), '', 'Trace complete.'].join('\n') };
  }

  const rows: string[] = [];
  let stars = 0;
  const silent = () => {
    stars++;
    rows.push(row(rows.length + 1, '   *        *        *     Request timed out.'));
  };
  const answered = (n: number, at: string) =>
    row(n + 1, `${n === 0 ? '  <1 ms    <1 ms    <1 ms' : '   1 ms     1 ms     1 ms'}  ${at}`);
  for (const [n, hop] of hops.entries()) {
    const heard = hearsFrom(net, on, hop, source);
    if (heard.ok) rows.push(answered(n, hop.ip));
    else silent();
    if (rows.length === 30 || stars === STARS) break;
  }
  const last = hops.at(-1);
  const done = end.is === 'arrived' && asked.ok;
  const seen = !!last && hearsFrom(net, on, last, source).ok;
  // A router looks for a route before it counts hops, so one without a route only ever says so.
  if (seen && end.is === 'no route') rows.pop();
  let complete = done || rows.length === 30;
  const what = unreachable(end, last?.device);
  if (last && seen && what) {
    rows.push(row(rows.length + 1, `${last.ip}  reports: Destination ${what} unreachable.`));
    complete = true;
  }
  while (!complete && stars < STARS) silent();
  return {
    text: [...head, ...rows, ...(complete ? ['', 'Trace complete.'] : ['^C'])].join('\n'),
    ...(!complete
      ? { note: 'It would go on like this to 30. We’ve stopped it here, as Ctrl+C does.' }
      : rows.some((each) => each.trimEnd().endsWith('  10.20.255.2')) && {
          note: 'fw01 answers a trace. Many firewalls don’t, and show up as a row of stars.',
        }),
  };
}

/**
 * What a trace sends: one that may go a single hop, then two, and so on. Each router throws away
 * the one that runs out there, and says so. A real one sends three of each.
 */
function probes(net: Net, on: HostId, ip: string, asked: Asked): Sent[] {
  const { hops, legs, end, source } = asked.there;
  // A router looks for a route first, and a loop would go on to 30.
  const short =
    end.is === 'loop'
      ? hops.slice(0, 3)
      : end.is === 'arrived' || end.is === 'no route'
        ? hops.slice(0, -1)
        : hops;
  const spent = short.map((hop, n): Sent => {
    const there = { ...asked.there, legs: legs.slice(0, n + 1), end: { is: 'arrived' as const } };
    const { trip } = hearsFrom(net, on, hop, source);
    const report = { trip, says: 'Time Exceeded (TTL expired in transit)' };
    return { service: 'Ping', to: ip, ttl: n + 1, asked: { ok: false, there }, report };
  });
  if (end.is === 'loop') return spent;
  const last = hops.at(-1);
  const what = last && unreachable(end, last.device);
  const report = what && {
    trip: hearsFrom(net, on, last, source).trip,
    says: `Destination ${what} unreachable`,
  };
  const whole: Sent = { service: 'Ping', to: ip, ttl: short.length + 1, asked };
  return [...spent, { ...whole, ...(report && { report }) }];
}

function brief(net: Net, on: HostId): string[] {
  const settings = using(net, on);
  const head = ['', 'Ethernet adapter Ethernet:', ''];
  if (!settings) {
    return [
      ...head,
      ...(net.hosts[on].released && lit(net, nic(on))
        ? [
            setting('Connection-specific DNS Suffix  .', ''),
            setting('Default Gateway . . . . . . . . .', ''),
          ]
        : [
            setting('Media State . . . . . . . . . . .', 'Media disconnected'),
            setting('Connection-specific DNS Suffix  .', suffix(net, on)),
          ]),
    ];
  }
  return [
    ...head,
    setting('Connection-specific DNS Suffix  .', settings.itself ? '' : suffix(net, on)),
    settings.itself
      ? setting('Autoconfiguration IPv4 Address. .', settings.ip)
      : setting('IPv4 Address. . . . . . . . . . .', settings.ip),
    setting('Subnet Mask . . . . . . . . . . .', mask(settings.length)),
    setting('Default Gateway . . . . . . . . .', settings.gateway),
  ];
}

/** The DHCP server hands this out too, so settings that were typed in don't have it. */
const suffix = (net: Net, on: HostId) =>
  net.hosts[on].typed || !net.hosts[on].lease ? '' : 'centre.test';

function everything(net: Net, on: HostId): string[] {
  const settings = using(net, on);
  const { name, mac, typed } = net.hosts[on];
  const auto = settings?.itself;
  return [
    setting('Host Name . . . . . . . . . . . .', name),
    setting('Primary Dns Suffix  . . . . . . .', 'centre.test'),
    setting('Node Type . . . . . . . . . . . .', 'Hybrid'),
    setting('IP Routing Enabled. . . . . . . .', 'No'),
    setting('WINS Proxy Enabled. . . . . . . .', 'No'),
    setting('DNS Suffix Search List. . . . . .', 'centre.test'),
    ...['', 'Ethernet adapter Ethernet:', ''],
    ...(lit(net, nic(on))
      ? []
      : [setting('Media State . . . . . . . . . . .', 'Media disconnected')]),
    setting('Connection-specific DNS Suffix  .', auto ? '' : suffix(net, on)),
    setting('Description . . . . . . . . . . .', 'Gigabit Ethernet Adapter'),
    setting('Physical Address. . . . . . . . .', mac),
    setting('DHCP Enabled. . . . . . . . . . .', typed ? 'No' : 'Yes'),
    setting('Autoconfiguration Enabled . . . .', 'Yes'),
    ...(settings
      ? [
          auto
            ? setting('Autoconfiguration IPv4 Address. .', `${settings.ip}(Preferred)`)
            : setting('IPv4 Address. . . . . . . . . . .', `${settings.ip}(Preferred)`),
          setting('Subnet Mask . . . . . . . . . . .', mask(settings.length)),
          setting('Default Gateway . . . . . . . . .', settings.gateway),
          ...(typed || auto
            ? []
            : [
                setting(
                  'DHCP Server . . . . . . . . . . .',
                  net.records['dns01.centre.test'] ?? '',
                ),
              ]),
          ...(settings.dns ? [setting('DNS Servers . . . . . . . . . . .', settings.dns)] : []),
          setting('NetBIOS over Tcpip. . . . . . . .', 'Enabled'),
        ]
      : lit(net, nic(on))
        ? [
            setting('Default Gateway . . . . . . . . .', ''),
            setting('NetBIOS over Tcpip. . . . . . . .', 'Enabled'),
          ]
        : []),
  ];
}

/** The IPv4 half of `route print`. The rows about the computer itself are always there. */
function routeTable(net: Net, on: HostId): string {
  const settings = using(net, on);
  const line = '='.repeat(75);
  const row = (to: string, wide: string, via: string, from: string, metric: number) =>
    `${to.padStart(17)}${wide.padStart(17)}${via.padStart(17)}${from.padStart(17)}${String(metric).padStart(7)}`;
  const own = (to: string, wide: string) => row(to, wide, 'On-link ', settings?.ip ?? '', 281);
  const loop = (to: string, wide: string) => row(to, wide, 'On-link ', '127.0.0.1', 331);
  const single = '255.255.255.255';
  const mac = net.hosts[on].mac.toLowerCase().replaceAll('-', ' ');
  const out = routes(net, on).find(({ via }) => via);
  const mine = settings
    ? [
        own(networkOf(settings.ip, settings.length), mask(settings.length)),
        own(settings.ip, single),
        own(lastOf(settings.ip, settings.length), single),
      ]
    : [];
  // Rows go by address, so one that Windows made up comes after 127.
  const late = !!settings && number(settings.ip) > number('127.255.255.255');
  // One that was typed in counts as further away than one from the DHCP server.
  const far = net.hosts[on].typed ? 281 : 25;
  return [
    line,
    'Interface List',
    `  6...${mac} ......Gigabit Ethernet Adapter`,
    '  1...........................Software Loopback Interface 1',
    line,
    '',
    'IPv4 Route Table',
    line,
    'Active Routes:',
    'Network Destination        Netmask          Gateway       Interface  Metric',
    ...(out && settings ? [row('0.0.0.0', '0.0.0.0', out.via ?? '', settings.ip, far)] : []),
    ...(late ? [] : mine),
    loop('127.0.0.0', '255.0.0.0'),
    loop('127.0.0.1', single),
    loop('127.255.255.255', single),
    ...(late ? mine : []),
    loop('224.0.0.0', '240.0.0.0'),
    ...(settings ? [own('224.0.0.0', '240.0.0.0')] : []),
    loop(single, single),
    ...(settings ? [own(single, single)] : []),
    line,
    'Persistent Routes:',
    // Windows keeps a way out that was typed in here as well.
    ...(net.hosts[on].typed?.gateway
      ? [
          '  Network Address          Netmask  Gateway Address  Metric',
          `${'0.0.0.0'.padStart(17)}${'0.0.0.0'.padStart(17)}${net.hosts[on].typed.gateway.padStart(17)}  Default`,
        ]
      : ['  None']),
  ].join('\n');
}
