import type { Machine, World } from '../../engine/contract';
import type { Command, Output } from '../command';
import { type Answer, ask, clean, dnsServers, HOSTS_TTL, isUnheard } from '../names';
import { psError } from '../powershell/errors';
import { plugged } from '../signin';
import { resolve } from '../vpn';

const learn = 'https://learn.microsoft.com/powershell/module';

/** Finding a name: Resolve-DnsName, nslookup and the DNS settings of a PC. */
export const commands: Command[] = [
  {
    name: 'Resolve-DnsName',
    summary: 'Look up a name the way Windows apps do',
    example: 'Resolve-DnsName lms.centre.test',
    source: `${learn}/dnsclient/resolve-dnsname`,
    params: [
      { name: 'Name', position: 0 },
      { name: 'Type', position: 1 },
      { name: 'Server' },
      { name: 'DnsOnly', isSwitch: true },
      { name: 'NoHostsFile', isSwitch: true },
      { name: 'CacheOnly', isSwitch: true },
    ],
    errorId: 'Microsoft.DnsClient.Commands.ResolveDnsName',
    run: (call) => {
      const { world, on, machine, line, get, has } = call;
      const name = get('Name');
      if (!name) return prompts('Name');
      const wanted = get('Type')?.toUpperCase();
      if (wanted && !['A', 'A_AAAA'].includes(wanted)) {
        return { text: '', note: 'This console only looks up addresses, which are type A.' };
      }

      // -DnsOnly leaves out LLMNR and NetBIOS, which nothing here uses. It says nothing about the
      // saved answers or the hosts file, so it's an ordinary lookup.
      const server = get('Server');
      const ip = server && addressOf(world, server);
      const withoutHosts = has('NoHostsFile') ? { ...machine, hosts: {} } : machine;
      const offline = !plugged(world, machine);
      let answer = ip && !offline ? ask(world, ip, name) : resolve(world, withoutHosts, name);
      if (has('CacheOnly') && answer.from !== 'saved') answer = { ...answer, addresses: [] };
      const via = ip ?? (has('NoHostsFile') || has('CacheOnly') ? 'part' : 'windows');

      if (answer.from === 'offline') {
        return {
          text: psError({
            from: 'Resolve-DnsName',
            message: `${name} : No DNS servers configured for local system`,
            line,
            about: `ResourceUnavailable: (${name}:String) [Resolve-DnsName], Win32Exception`,
            id: 'DNS_ERROR_NO_DNS_SERVERS,Microsoft.DnsClient.Commands.ResolveDnsName',
          }),
        };
      }
      if (answer.from === 'silence') {
        return {
          text: psError({
            from: 'Resolve-DnsName',
            message: `${name} : This operation returned because the timeout period expired`,
            line,
            about: `OperationTimeout: (${name}:String) [Resolve-DnsName], Win32Exception`,
            id: 'ERROR_TIMEOUT,Microsoft.DnsClient.Commands.ResolveDnsName',
          }),
        };
      }
      if (answer.addresses.length === 0) {
        return {
          text: psError({
            from: 'Resolve-DnsName',
            message: `${name} : DNS name does not exist`,
            line,
            about: `ResourceUnavailable: (${name}:String) [Resolve-DnsName], Win32Exception`,
            id: 'DNS_ERROR_RCODE_NAME_ERROR,Microsoft.DnsClient.Commands.ResolveDnsName',
          }),
          ...unheard(world, name),
          observed: answers(on, via, name, answer),
        };
      }
      return {
        objects: {
          items: answer.addresses.map((address) => ({
            Name: clean(name),
            Type: 'A',
            TTL: String(answer.ttl),
            Section: 'Answer',
            IPAddress: address,
          })),
          layout: [
            'Name',
            { head: 'Type', width: 6 },
            { head: 'TTL', width: 5 },
            { head: 'Section', width: 10 },
            'IPAddress',
          ],
        },
        observed: answers(on, via, name, answer).map((saw) => ({ saw, in: ['IPAddress'] })),
      };
    },
  },
  {
    name: 'nslookup',
    summary: 'Ask a DNS server directly, skipping what the PC has saved',
    example: 'nslookup lms.centre.test 10.20.0.10',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/nslookup',
    run: ({ world, on, machine, words }) => {
      const [name, server = dnsServers(machine)[0] ?? ''] = words.filter(
        (word) => !word.startsWith('-'),
      );
      if (!name)
        return {
          text: '',
          note: 'Give it a name to look up. Its own prompt isn’t part of this console.',
        };
      if (!plugged(world, machine)) return noNetwork;
      const ip = addressOf(world, server);
      const label = world.dnsServers?.[ip]?.label ?? 'UnKnown';
      const answer = ask(world, ip, name);
      if (answer.from === 'silence') {
        const wait = ['DNS request timed out.', '    timeout was 2 seconds.'];
        return {
          text: [
            ...wait,
            `Server:  ${label}`,
            `Address:  ${ip}`,
            '',
            ...[...wait, ...wait],
            `*** Request to ${label} timed-out`,
            '',
          ].join('\n'),
        };
      }
      const [first, ...rest] = answer.addresses;
      return {
        text: [
          `Server:  ${label}`,
          `Address:  ${ip}`,
          '',
          ...(first && answer.from === 'elsewhere' ? ['Non-authoritative answer:'] : []),
          ...(first
            ? rest.length
              ? [
                  `Name:    ${clean(name)}`,
                  `Addresses:  ${first}`,
                  ...rest.map((each) => `          ${each}`),
                ]
              : [`Name:    ${clean(name)}`, `Address:  ${first}`]
            : [`*** ${label} can't find ${name}: Non-existent domain`]),
          '',
        ].join('\n'),
        ...unheard(world, name),
        // Without a server on the line, it says which one the PC asks.
        observed: [
          ...answers(on, ip, name, answer),
          ...(words.includes(server) ? [] : [servers(on, machine)]),
        ],
      };
    },
  },
  {
    name: 'Get-DnsClientCache',
    summary: 'See the answers a PC has saved',
    example: 'Get-DnsClientCache',
    source: `${learn}/dnsclient/get-dnsclientcache`,
    params: [{ name: 'Entry', aliases: ['Name'], position: 0 }],
    run: ({ on, machine, get }) => {
      const want = get('Entry');
      const saved = savedAnswers(machine).filter(({ name }) => !want || name === clean(want));
      const rows = saved.map(({ name, address, ttl }) =>
        [
          name.padEnd(25),
          name.padEnd(25),
          'A'.padEnd(6),
          'Success'.padEnd(9),
          'Answer ',
          String(ttl).padStart(6),
          '     4',
          address,
        ].join(' '),
      );
      return {
        text: rows.length ? [...cacheHead, ...rows, ''].join('\n') : '',
        observed: saved.map(({ name, address }) => ({ topic: 'dns.saved', on, name, address })),
      };
    },
  },
  {
    name: 'Get-DnsClientServerAddress',
    summary: 'See which DNS servers a PC asks',
    example: 'Get-DnsClientServerAddress',
    source: `${learn}/dnsclient/get-dnsclientserveraddress`,
    params: [{ name: 'InterfaceAlias', position: 0 }, { name: 'AddressFamily' }],
    run: ({ world, on, machine }) => {
      if (!plugged(world, machine)) return noNetwork;
      return {
        text: [
          '',
          'InterfaceAlias               Interface Address ServerAddresses',
          '                             Index     Family',
          '--------------               --------- ------- ---------------',
          `Ethernet                             6 IPv4    {${dnsServers(machine).join(', ')}}`,
          'Ethernet                             6 IPv6    {}',
          '',
        ].join('\n'),
        observed: [servers(on, machine)],
      };
    },
  },
  {
    name: 'Set-DnsClientServerAddress',
    summary:
      'Change which DNS servers a PC asks, or go back to the ones the network hands out (-ResetServerAddresses)',
    example: 'Set-DnsClientServerAddress -InterfaceAlias Ethernet -ResetServerAddresses',
    source: `${learn}/dnsclient/set-dnsclientserveraddress`,
    params: [
      { name: 'InterfaceAlias', position: 0 },
      { name: 'InterfaceIndex' },
      { name: 'ServerAddresses', aliases: ['Addresses'] },
      { name: 'ResetServerAddresses', isSwitch: true, aliases: ['ResetAddresses'] },
    ],
    run: ({ on, all, get, has }) => {
      const adapter =
        get('InterfaceAlias') ?? (get('InterfaceIndex') === '6' ? 'Ethernet' : undefined);
      const wanted = all('ServerAddresses');
      if (adapter?.toLowerCase() !== 'ethernet') {
        return { text: '', note: 'Say which connection to change. This PC’s is called Ethernet.' };
      }
      if (!has('ResetServerAddresses') && wanted.length === 0) {
        return {
          text: '',
          note: 'Say what to change it to: -ServerAddresses and an address, or -ResetServerAddresses.',
        };
      }
      return done(
        (draft) => {
          const machine = draft.machines?.[on];
          if (!machine) return;
          if (has('ResetServerAddresses')) delete machine.dnsSet;
          else machine.dnsSet = wanted;
        },
        has('ResetServerAddresses')
          ? undefined
          : 'No output means it worked. The PC now keeps that address, whatever the network hands out later.',
      );
    },
  },
  {
    name: 'Clear-DnsClientCache',
    summary: 'Clear a PC’s saved DNS answers',
    example: 'Clear-DnsClientCache',
    source: `${learn}/dnsclient/clear-dnsclientcache`,
    params: [],
    run: ({ on }) => done(forget(on)),
  },
  {
    name: 'Get-DnsServerResourceRecord',
    summary: 'Read the records on a DNS server',
    example: 'Get-DnsServerResourceRecord -ZoneName centre.test -Name lms',
    source: `${learn}/dnsserver/get-dnsserverresourcerecord`,
    on: isDnsServer,
    params: [{ name: 'ZoneName', position: 0 }, { name: 'Name', position: 1 }, { name: 'RRType' }],
    run: ({ world, on, machine, line, get }) => {
      const zone = get('ZoneName');
      if (!zone) return prompts('ZoneName');
      const records = Object.entries(world.dnsServers?.[machine.ip]?.records ?? {}).filter(
        ([name]) =>
          name.endsWith(`.${zone.toLowerCase()}`) &&
          (!get('Name') || name === full(get('Name') ?? '', zone)),
      );
      if (records.length === 0)
        return missing('Get-DnsServerResourceRecord', get('Name') ?? '', zone, machine, line);
      return {
        objects: {
          items: records.flatMap(([name, { addresses, ttl }]) =>
            addresses.map((address) => ({
              HostName: name.slice(0, -zone.length - 1),
              RecordType: 'A',
              Type: '1',
              Timestamp: '0',
              TimeToLive: `${String(Math.floor(ttl / 3600)).padStart(2, '0')}:${String(Math.floor((ttl % 3600) / 60)).padStart(2, '0')}:00`,
              RecordData: address,
            })),
          ),
          layout: ['HostName', 'RecordType', 'Type', 'Timestamp', 'TimeToLive', 'RecordData'],
        },
        observed: records.flatMap(([name, { addresses }]) =>
          addresses.map((address) => ({
            saw: { topic: 'dns.answer', on, via: machine.ip, name, address },
            in: ['RecordData'],
          })),
        ),
      };
    },
  },
  {
    name: 'Add-DnsServerResourceRecordA',
    summary: 'Add an address record to a DNS server',
    example:
      'Add-DnsServerResourceRecordA -ZoneName centre.test -Name test -IPv4Address 10.20.4.99',
    source: `${learn}/dnsserver/add-dnsserverresourcerecorda`,
    on: isDnsServer,
    params: [
      { name: 'ZoneName', position: 0 },
      { name: 'Name', position: 1 },
      { name: 'IPv4Address', position: 2 },
      { name: 'TimeToLive' },
      { name: 'CreatePtr', isSwitch: true },
      { name: 'AllowUpdateAny', isSwitch: true },
      { name: 'AgeRecord', isSwitch: true },
      { name: 'PassThru', isSwitch: true },
    ],
    run: ({ machine, all, get }) => {
      const [name, zone] = [get('Name'), get('ZoneName')];
      const addresses = all('IPv4Address');
      if (!name) return prompts('Name');
      if (!zone) return prompts('ZoneName');
      if (addresses.length === 0) return prompts('IPv4Address[0]');
      return done((draft) => {
        const records = draft.dnsServers?.[machine.ip]?.records;
        if (!records) return;
        // A second record doesn't replace the first: the name then has both addresses.
        const old = records[full(name, zone)];
        records[full(name, zone)] = {
          ttl: old?.ttl ?? 3600,
          addresses: [...new Set([...(old?.addresses ?? []), ...addresses])],
        };
      });
    },
  },
  {
    name: 'Remove-DnsServerResourceRecord',
    summary: 'Remove a record from a DNS server',
    example: 'Remove-DnsServerResourceRecord -ZoneName centre.test -Name test -RRType A -Force',
    source: `${learn}/dnsserver/remove-dnsserverresourcerecord`,
    on: isDnsServer,
    params: [
      { name: 'ZoneName', position: 0 },
      { name: 'Name', position: 1 },
      { name: 'RRType', position: 2 },
      { name: 'RecordData' },
      { name: 'Force', isSwitch: true },
    ],
    run: ({ world, machine, line, all, get, has }) => {
      const [name, zone] = [get('Name'), get('ZoneName')];
      if (!zone) return prompts('ZoneName');
      if (!get('RRType')) return prompts('RRType');
      if (!name) return prompts('Name');
      const key = full(name, zone);
      if (!world.dnsServers?.[machine.ip]?.records[key]) {
        return missing('Remove-DnsServerResourceRecord', name, zone, machine, line);
      }
      if (!has('Force')) {
        return {
          text: '',
          note: 'It would stop to ask you to confirm. Add -Force to say yes in advance.',
        };
      }
      const data = all('RecordData');
      return done((draft) => {
        const records = draft.dnsServers?.[machine.ip]?.records;
        const left = records?.[key]?.addresses.filter(
          (each) => data.length > 0 && !data.includes(each),
        );
        if (!records?.[key]) return;
        if (left?.length) records[key].addresses = left;
        else delete records[key];
      });
    },
  },
];

function isDnsServer(machine: Machine, world: World): boolean {
  return !!world.dnsServers?.[machine.ip];
}

function full(name: string, zone: string): string {
  return clean(`${name}.${zone}`);
}

/**
 * What a PC would answer without asking anyone. Lines in its own list are loaded with the rest. Shared with ipconfig.
 */
/** For what we couldn't find a real example of. Better to say so than to make it up. */
export const noNetwork: Output = {
  text: '',
  note: 'This PC isn’t on any network, and this console doesn’t have what the real command prints then. ipconfig shows the connection.',
};

export function savedAnswers(machine: Machine) {
  return [
    ...Object.entries(machine.hosts ?? {}).map(([name, address]) => ({
      name,
      address,
      ttl: HOSTS_TTL,
    })),
    ...Object.entries(machine.dnsCache ?? {}).map(([name, answer]) => ({ name, ...answer })),
  ];
}

const cacheHead = [
  '',
  'Entry                     RecordName                Record Status    Section TimeTo Data   Data',
  '                                                    Type                     Live   Length',
  '-----                     ----------                ------ ------    ------- ------ ------ ----',
];

/** Clears saved answers. Shared with ipconfig. */
export function forget(on: string) {
  return (draft: World) => {
    const machine = draft.machines?.[on];
    if (machine) delete machine.dnsCache;
  };
}

/** What the DNS settings of a PC prove. Shared with ipconfig. */
export function servers(on: string, machine: Machine) {
  return { topic: 'dns.servers', on, first: dnsServers(machine)[0] ?? 'none' };
}

/** What an answer proves. `via` is 'windows' for the full route, or the server that was asked. */
export function answers(on: string, via: string, name: string, answer: Answer) {
  const found = answer.addresses.length ? answer.addresses : ['none'];
  return found.map((address) => ({ topic: 'dns.answer', on, via, name: clean(name), address }));
}

/** Accepts a server's address, or its name. */
function addressOf(world: World, server: string): string {
  const known = Object.entries(world.dnsServers ?? {}).find(
    ([ip, { label }]) => ip === server || label === clean(server),
  );
  return known?.[0] ?? server;
}

/** A slip of the keys shouldn't look like a finding. */
function unheard(world: World, name: string) {
  return isUnheard(world, name) ? { note: `Nothing is called ${name}. Check the spelling.` } : {};
}

function done(change: (draft: World) => void, note = 'No output means it worked.'): Output {
  return { text: '', change, note };
}

function prompts(param: string): Output {
  return { text: '', note: `It would stop to ask for ${param}. Give it on the same line instead.` };
}

function missing(from: string, name: string, zone: string, server: Machine, line: string): Output {
  return {
    text: psError({
      from,
      message: `Failed to get ${name} record in ${zone} zone on ${server.host} server.`,
      line,
      about: `ObjectNotFound: (${name}:root/Microsoft/...rResourceRecord) [${from}], CimException`,
      id: `WIN32 9714,${from}`,
    }),
  };
}
