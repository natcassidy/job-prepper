import type { Machine } from '../../engine/contract';
import type { Command, Output } from '../command';
import { dnsServers, listener, resolve } from '../names';
import { list } from '../powershell/format';
import { answers, forget, servers } from './dns';

/** Getting from one computer to another: ipconfig, ping and Test-NetConnection. */
export const commands: Command[] = [
  {
    name: 'ipconfig',
    summary:
      'See a PC’s network settings. /all shows its DNS servers, /flushdns clears saved answers',
    example: 'ipconfig /all',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/ipconfig',
    run: ({ on, machine, words }) => {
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
      if (option === '/all') return { text: everything(machine), observed: [servers(on, machine)] };
      if (option) return { text: '', note: 'This console knows /all, /displaydns and /flushdns.' };
      return {
        text: [
          ...['', 'Windows IP Configuration', '', '', 'Ethernet adapter Ethernet:', ''],
          setting('Connection-specific DNS Suffix  .', 'centre.test'),
          setting('IPv4 Address. . . . . . . . . . .', machine.ip),
          setting('Subnet Mask . . . . . . . . . . .', '255.255.255.0'),
          setting('Default Gateway . . . . . . . . .', router(machine)),
        ].join('\n'),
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
    run: ({ on, machine }) => ({
      text: list([
        {
          InterfaceAlias: 'Ethernet',
          InterfaceIndex: '6',
          InterfaceDescription: 'Gigabit Ethernet Adapter',
          'NetProfile.Name': 'centre.test',
          IPv4Address: machine.ip,
          IPv6DefaultGateway: '',
          IPv4DefaultGateway: router(machine),
          DNSServer: dnsServers(machine).join('\n                       '),
        },
      ]),
      observed: [servers(on, machine)],
    }),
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
      const target = words.find((word) => !/^[-/]/.test(word));
      if (!target) return { text: '', note: 'Give it a name or an address.' };
      const { ip, observed } = reach(world, on, machine, target);
      if (!ip) {
        return {
          text: `Ping request could not find host ${target}. Please check the name and try again.`,
          observed,
        };
      }
      const ok = awake(world, ip);
      const reply = ok ? `Reply from ${ip}: bytes=32 time=1ms TTL=127` : 'Request timed out.';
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
                '    Minimum = 1ms, Maximum = 1ms, Average = 1ms',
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
      const way = { InterfaceAlias: 'Ethernet', SourceAddress: machine.ip };
      const ping = (ok: boolean) => ({
        PingSucceeded: ok ? 'True' : 'False',
        'PingReplyDetails (RTT)': ok ? '1 ms' : '0 ms',
      });
      const replies = awake(world, ip);
      const noReply = `WARNING: Ping to ${ip} failed with status: TimedOut\n`;

      if (!port) {
        return {
          text: `${replies ? '' : noReply}${list([{ ComputerName: target, RemoteAddress: ip, ...way, ...ping(replies) }])}`,
          observed: [...observed, { topic: 'ping', on, ip, ok: replies }],
        };
      }
      // It only pings when the port doesn't answer, so a success is shorter.
      const ok = !!listener(world, ip, port);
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
        observed: [...observed, { topic: 'tcp.test', on, ip, port, ok }],
      } satisfies Output;
    },
  },
];

const commonPorts: Record<string, number> = { HTTP: 80, RDP: 3389, SMB: 445, WINRM: 5985 };

function isAddress(text: string): boolean {
  return /^\d+(\.\d+){3}$/.test(text);
}

/** Turns a name into an address the way Windows would, noting what that proved. */
function reach(world: Parameters<typeof resolve>[0], on: string, machine: Machine, target: string) {
  if (isAddress(target)) return { ip: target, observed: [] };
  const answer = resolve(world, machine, target);
  return { ip: answer.addresses[0], observed: answers(on, 'windows', target, answer) };
}

function awake(world: Parameters<typeof resolve>[0], ip: string): boolean {
  return (
    !!world.listeners?.some((entry) => entry.ip === ip) ||
    Object.values(world.machines ?? {}).some((machine) => machine.ip === ip)
  );
}

/** What a PC would answer without asking anyone. Lines in its own list are loaded with the rest. */
function savedAnswers(machine: Machine) {
  return [
    ...Object.entries(machine.hosts ?? {}).map(([name, address]) => ({ name, address, ttl: 0 })),
    ...Object.entries(machine.dnsCache ?? {}).map(([name, answer]) => ({ name, ...answer })),
  ];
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

function router(machine: Machine): string {
  return machine.ip.replace(/\d+$/, '1');
}

function setting(label: string, value: string): string {
  return `   ${label} : ${value}`;
}

function everything(machine: Machine): string {
  // 00-00-5E-00-53-xx is set aside for examples, like the .test names.
  const card = Number(machine.ip.split('.').at(-1)).toString(16).padStart(2, '0').toUpperCase();
  const [first = '', ...rest] = dnsServers(machine);
  return [
    ...['', 'Windows IP Configuration', ''],
    setting('Host Name . . . . . . . . . . . .', machine.host),
    setting('Primary Dns Suffix  . . . . . . .', 'centre.test'),
    setting('Node Type . . . . . . . . . . . .', 'Hybrid'),
    setting('IP Routing Enabled. . . . . . . .', 'No'),
    setting('WINS Proxy Enabled. . . . . . . .', 'No'),
    setting('DNS Suffix Search List. . . . . .', 'centre.test'),
    ...['', 'Ethernet adapter Ethernet:', ''],
    setting('Connection-specific DNS Suffix  .', 'centre.test'),
    setting('Description . . . . . . . . . . .', 'Gigabit Ethernet Adapter'),
    setting('Physical Address. . . . . . . . .', `00-00-5E-00-53-${card}`),
    setting('DHCP Enabled. . . . . . . . . . .', 'Yes'),
    setting('Autoconfiguration Enabled . . . .', 'Yes'),
    setting('IPv4 Address. . . . . . . . . . .', `${machine.ip}(Preferred)`),
    setting('Subnet Mask . . . . . . . . . . .', '255.255.255.0'),
    setting('Default Gateway . . . . . . . . .', router(machine)),
    setting('DHCP Server . . . . . . . . . . .', machine.dns[0] ?? ''),
    setting('DNS Servers . . . . . . . . . . .', first),
    ...rest.map((each) => `${' '.repeat(39)}${each}`),
    setting('NetBIOS over Tcpip. . . . . . . .', 'Enabled'),
  ].join('\n');
}
