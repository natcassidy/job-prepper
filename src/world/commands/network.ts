import type { Machine, World } from '../../engine/contract';
import type { Command, Output } from '../command';
import { dnsServers } from '../names';
import { list } from '../powershell/format';
import { plugged } from '../signin';
import { answering, isInside, resolve } from '../vpn';
import { answers, forget, noNetwork, savedAnswers, servers } from './dns';

/** Getting from one computer to another: ipconfig, ping and Test-NetConnection. */
export const commands: Command[] = [
  {
    name: 'ipconfig',
    summary:
      'See a PC’s network settings. /all shows its DNS servers, /flushdns clears saved answers',
    example: 'ipconfig /all',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/ipconfig',
    run: ({ world, on, machine, words }) => {
      const up = plugged(world, machine);
      const connected = { topic: 'link.read', on, up };
      const option = words[0]?.toLowerCase().replace(/^-/, '/');
      if (option === '/flushdns') {
        return {
          text: '\nWindows IP Configuration\n\nSuccessfully flushed the DNS Resolver Cache.\n',
          change: forget(on),
        };
      }
      if (option === '/displaydns') {
        const saved = savedAnswers(machine);
        return {
          text: `\nWindows IP Configuration\n${saved.map(savedAnswer).join('')}`,
          observed: saved.map(({ name, address }) => ({ topic: 'dns.saved', on, name, address })),
        };
      }
      if (option === '/all') {
        return {
          text: everything(machine, up),
          observed: [connected, ...(up ? [servers(on, machine)] : [])],
        };
      }
      if (option) return { text: '', note: 'This console knows /all, /displaydns and /flushdns.' };
      return {
        text: [
          ...['', 'Windows IP Configuration', '', '', card(machine).heading, ''],
          ...(up ? [] : [noCable]),
          setting('Connection-specific DNS Suffix  .', card(machine).suffix),
          ...(up
            ? [
                setting('IPv4 Address. . . . . . . . . . .', machine.ip),
                setting('Subnet Mask . . . . . . . . . . .', '255.255.255.0'),
                setting('Default Gateway . . . . . . . . .', router(machine)),
              ]
            : []),
        ].join('\n'),
        observed: [connected],
      };
    },
  },
  {
    name: 'Get-NetIPConfiguration',
    aliases: ['gip'],
    summary: 'See a PC’s address, its way out and the DNS server it asks',
    example: 'Get-NetIPConfiguration',
    source: 'https://learn.microsoft.com/powershell/module/nettcpip/get-netipconfiguration',
    params: [
      { name: 'InterfaceAlias', position: 0 },
      { name: 'Detailed', isSwitch: true },
    ],
    run: ({ world, on, machine }) => {
      if (!plugged(world, machine)) return noNetwork;
      const about = {
        InterfaceAlias: card(machine).name,
        InterfaceIndex: '6',
        InterfaceDescription: card(machine).description,
      };
      const connected = { topic: 'link.read', on, up: true };
      return {
        text: list([
          {
            ...about,
            'NetProfile.Name': card(machine).network,
            IPv4Address: machine.ip,
            IPv6DefaultGateway: '',
            IPv4DefaultGateway: router(machine),
            DNSServer: dnsServers(machine).join('\n'),
          },
        ]),
        observed: [connected, servers(on, machine)],
      };
    },
  },
  {
    name: 'hostname',
    summary: 'See which computer you’re on',
    example: 'hostname',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/hostname',
    run: ({ machine }) => ({ text: machine.host }),
  },
  {
    name: 'ping',
    summary: 'See whether an address replies at all',
    example: 'ping lms.centre.test',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/ping',
    run: ({ world, on, machine, words }) => {
      // An option can have a value after it, and that isn't the target.
      if (words.some((word) => /^[-/]/.test(word))) {
        return {
          text: '',
          note: 'Here it takes only a name or an address, and always sends four.',
        };
      }
      const [target] = words;
      if (!target) return { text: '', note: 'Give it a name or an address.' };
      const { ip, observed } = reach(world, on, machine, target);
      if (!ip) {
        return {
          text: `Ping request could not find host ${target}. Please check the name and try again.`,
          observed,
        };
      }
      if (!plugged(world, machine)) {
        const failed = 'PING: transmit failed. General failure.';
        return {
          text: [
            '',
            `Pinging ${ip} with 32 bytes of data:`,
            ...[failed, failed, failed, failed],
            '',
            `Ping statistics for ${ip}:`,
            '    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),',
          ].join('\n'),
          observed: [{ topic: 'ping', on, ip, ok: false }],
        };
      }
      const ok = awake(world, machine, ip);
      const { ms, hops } = card(machine);
      // Windows starts at 128, and each router on the way takes off one.
      const near = subnet(ip) === subnet(machine.ip);
      const reply = ok
        ? `Reply from ${ip}: bytes=32 time${near ? '<1' : `=${ms}`}ms TTL=${128 - (near ? 0 : hops)}`
        : 'Request timed out.';
      const took = near ? 0 : ms; // <1ms counts as none
      const shown = isAddress(target) ? target : `${target} [${ip}]`;
      return {
        text: [
          '',
          `Pinging ${shown} with 32 bytes of data:`,
          ...[reply, reply, reply, reply],
          '',
          `Ping statistics for ${ip}:`,
          ok
            ? '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),'
            : '    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),',
          ...(ok
            ? [
                'Approximate round trip times in milli-seconds:',
                `    Minimum = ${took}ms, Maximum = ${took}ms, Average = ${took}ms`,
              ]
            : []),
        ].join('\n'),
        observed: [...observed, { topic: 'ping', on, ip, ok }],
      };
    },
  },
  {
    name: 'Test-NetConnection',
    aliases: ['tnc'],
    summary: 'See whether a server answers on a port',
    example: 'Test-NetConnection 10.20.4.32 -Port 443',
    source: 'https://learn.microsoft.com/powershell/module/nettcpip/test-netconnection',
    params: [
      { name: 'ComputerName', position: 0, aliases: ['RemoteAddress', 'cn'] },
      { name: 'CommonTCPPort', position: 1 },
      { name: 'Port', aliases: ['RemotePort'] },
      { name: 'InformationLevel' },
    ],
    run: ({ world, on, machine, get }) => {
      const target = get('ComputerName');
      if (!target) return { text: '', note: 'Say which computer to test, by name or address.' };
      const common = get('CommonTCPPort')?.toUpperCase();
      const port = Number(get('Port') ?? commonPorts[common ?? ''] ?? 0);
      const { ip, observed } = reach(world, on, machine, target);
      if (!ip) {
        return {
          text: `WARNING: Name resolution of ${target} failed\n${list([
            {
              ComputerName: target,
              RemoteAddress: '',
              InterfaceAlias: '',
              SourceAddress: '',
              PingSucceeded: 'False',
            },
          ])}`,
          observed,
        };
      }
      if (!plugged(world, machine)) return noNetwork;
      const way = { InterfaceAlias: card(machine).name, SourceAddress: machine.ip };
      const ping = (ok: boolean) => ({
        PingSucceeded: ok ? 'True' : 'False',
        'PingReplyDetails (RTT)': ok ? `${card(machine).ms} ms` : '0 ms',
      });
      const replies = awake(world, machine, ip);
      const noReply = `WARNING: Ping to ${ip} failed with status: TimedOut\n`;

      if (!port) {
        return {
          text: `${replies ? '' : noReply}${list([{ ComputerName: target, RemoteAddress: ip, ...way, ...ping(replies) }])}`,
          observed: [...observed, { topic: 'ping', on, ip, ok: replies }],
        };
      }
      // It shows the ping when the port doesn't answer, so a success is shorter.
      const ok = !!answering(world, machine, ip, port);
      const result = {
        ComputerName: target,
        RemoteAddress: ip,
        RemotePort: String(port),
        ...way,
        ...(!ok && ping(replies)),
        TcpTestSucceeded: ok ? 'True' : 'False',
      };
      const failed = `WARNING: TCP connect to (${ip} : ${port}) failed\n${replies ? '' : noReply}`;
      return {
        text: `${ok ? '' : failed}${list([result])}`,
        observed: [
          ...observed,
          { topic: 'tcp.test', on, ip, port, ok },
          ...(ok ? [] : [{ topic: 'ping', on, ip, ok: replies }]),
        ],
      } satisfies Output;
    },
  },
];

const commonPorts: Record<string, number> = { HTTP: 80, RDP: 3389, SMB: 445, WINRM: 5985 };

function isAddress(text: string): boolean {
  return /^\d+(\.\d+){3}$/.test(text);
}

/** Turns a name into an address the way Windows would, noting what that proved. */
function reach(world: World, on: string, machine: Machine, target: string) {
  if (isAddress(target)) return { ip: target, observed: [] };
  const answer = resolve(world, machine, target);
  return { ip: answer.addresses[0], observed: answers(on, 'windows', target, answer) };
}

function awake(world: World, from: Machine, ip: string): boolean {
  if (ip.startsWith('10.') && !isInside(world, from)) return false;
  if (Object.values(world.machines ?? {}).some((machine) => machine.ip === ip && machine.off)) {
    return false;
  }
  return (
    !!world.listeners?.some((entry) => entry.ip === ip) ||
    Object.values(world.machines ?? {}).some((machine) => machine.ip === ip)
  );
}

function savedAnswer({ name, address, ttl }: { name: string; address: string; ttl: number }) {
  return [
    '',
    `    ${name}`,
    '    ----------------------------------------',
    `    Record Name . . . . . : ${name}`,
    '    Record Type . . . . . : 1',
    `    Time To Live  . . . . : ${ttl}`,
    '    Data Length . . . . . : 4',
    '    Section . . . . . . . : Answer',
    `    A (Host) Record . . . : ${address}`,
    '',
  ].join('\n');
}

/** At the centre a PC is on a cable. At home it's on someone's own Wi-Fi, further away. */
function card(machine: Machine) {
  return machine.away
    ? {
        name: 'Wi-Fi',
        heading: 'Wireless LAN adapter Wi-Fi:',
        description: 'Wireless Network Adapter',
        network: 'Home',
        suffix: '',
        ms: 18,
        hops: 10,
      }
    : {
        name: 'Ethernet',
        heading: 'Ethernet adapter Ethernet:',
        description: 'Gigabit Ethernet Adapter',
        network: 'centre.test',
        suffix: 'centre.test',
        ms: 1,
        hops: 1,
      };
}

/** The first three numbers, which every computer on one stretch of network shares here. */
function subnet(ip: string): string {
  return ip.replace(/\d+$/, '');
}

function router(machine: Machine): string {
  return `${subnet(machine.ip)}1`;
}

function setting(label: string, value: string): string {
  return `   ${label} : ${value}`;
}

const noCable = setting('Media State . . . . . . . . . . .', 'Media disconnected');

function everything(machine: Machine, up: boolean): string {
  // 00-00-5E-00-53-xx is set aside for examples, like the .test names.
  const last = Number(machine.ip.split('.').at(-1)).toString(16).padStart(2, '0').toUpperCase();
  const { heading, description, suffix } = card(machine);
  const domain = machine.joined === false ? '' : 'centre.test';
  return [
    ...['', 'Windows IP Configuration', ''],
    setting('Host Name . . . . . . . . . . . .', machine.host),
    setting('Primary Dns Suffix  . . . . . . .', domain),
    setting('Node Type . . . . . . . . . . . .', 'Hybrid'),
    setting('IP Routing Enabled. . . . . . . .', 'No'),
    setting('WINS Proxy Enabled. . . . . . . .', 'No'),
    ...(domain ? [setting('DNS Suffix Search List. . . . . .', domain)] : []),
    ...['', heading, ''],
    ...(up ? [] : [noCable]),
    setting('Connection-specific DNS Suffix  .', suffix),
    setting('Description . . . . . . . . . . .', description),
    setting('Physical Address. . . . . . . . .', `00-00-5E-00-53-${last}`),
    setting('DHCP Enabled. . . . . . . . . . .', 'Yes'),
    setting('Autoconfiguration Enabled . . . .', 'Yes'),
    ...(up ? addresses(machine) : []),
  ].join('\n');
}

function addresses(machine: Machine): string[] {
  const [first = '', ...rest] = dnsServers(machine);
  return [
    setting('IPv4 Address. . . . . . . . . . .', `${machine.ip}(Preferred)`),
    setting('Subnet Mask . . . . . . . . . . .', '255.255.255.0'),
    setting('Default Gateway . . . . . . . . .', router(machine)),
    setting('DHCP Server . . . . . . . . . . .', machine.dns[0] ?? ''),
    setting('DNS Servers . . . . . . . . . . .', first),
    ...rest.map((each) => `${' '.repeat(39)}${each}`),
    setting('NetBIOS over Tcpip. . . . . . . .', 'Enabled'),
  ];
}
