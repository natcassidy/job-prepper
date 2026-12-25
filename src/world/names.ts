import type { Listener, Machine, World } from '../engine/contract';

export interface Answer {
  addresses: string[]; // empty when nobody knows the name
  ttl: number;
  // 'elsewhere': the server passed the question on. 'silence': nothing at that address answers DNS.
  from: 'hosts' | 'saved' | 'server' | 'elsewhere' | 'silence';
}

/** Lines in the PC's own list get a long lifetime. The number is from Microsoft's example. */
export const HOSTS_TTL = 60440;

/** What any DNS server can find on the internet. 203.0.113.x is set aside for examples. */
const internet: Record<string, string> = {
  'www.example.com': '203.0.113.80',
  // The centre's way in from outside, so its names have to be public.
  'vpn.centre.test': '203.0.113.10',
  'vpn01.centre.test': '203.0.113.10',
};

/**
 * Finds a name the way Windows apps do: the PC's own list, its saved answers, then the DNS server.
 * Windows describes the saved answers as coming first, but it loads the hosts file into them, so a
 * line in that file always wins.
 * https://learn.microsoft.com/troubleshoot/windows-client/networking/troubleshoot-dns-client-resolution-issues
 */
export function lookUp(world: World, machine: Machine, name: string): Answer {
  const own = pick(machine.hosts, name);
  if (own) return { addresses: [own], ttl: HOSTS_TTL, from: 'hosts' };
  const saved = pick(machine.dnsCache, name);
  if (saved) return { addresses: [saved.address], ttl: saved.ttl, from: 'saved' };
  if (!plugged(world, machine)) return { addresses: [], ttl: 0, from: 'silence' };
  return ask(world, dnsServers(machine)[0], name);
}

/** False when a computer's network cable goes to a socket that leads nowhere. */
export function plugged(world: World, machine: Machine): boolean {
  return !machine.socket || world.sockets?.[machine.socket] !== false;
}

/** The DNS servers a PC asks. Ones typed in by hand win over what the network hands out. */
export function dnsServers(machine: Machine): string[] {
  return machine.dnsSet ?? machine.dns;
}

/** Asks one DNS server, skipping everything the PC knows by itself. */
export function ask(world: World, server: string | undefined, name: string): Answer {
  const known = world.dnsServers?.[server ?? ''];
  if (!known) return { addresses: [], ttl: 0, from: 'silence' };
  const record = pick(known.records, name);
  if (record) return { ...record, from: 'server' };
  const outside = pick(internet, name);
  return { addresses: outside ? [outside] : [], ttl: outside ? 300 : 0, from: 'elsewhere' };
}

/** Names ignore case and a dot at the end. Windows adds the centre's own ending to a short name. */
export function clean(name: string): string {
  const plain = name.toLowerCase().replace(/\.$/, '');
  return /[.:]/.test(plain) || !plain ? plain : `${plain}.${SUFFIX}`;
}

/** What `ipconfig` calls the connection-specific DNS suffix. */
export const SUFFIX = 'centre.test';

/** True when a name is made up, or mistyped: no DNS server in the story has it. */
export function isUnheard(world: World, name: string): boolean {
  const known = [internet, ...Object.values(world.dnsServers ?? {}).map((each) => each.records)];
  return !known.some((names) => pick(names as Record<string, unknown>, name));
}

function pick<T>(from: Record<string, T> | undefined, name: string): T | undefined {
  return from && Object.hasOwn(from, clean(name)) ? from[clean(name)] : undefined;
}

/** What answers at an address and port, if anything does. */
export function listener(world: World, ip: string, port: number): Listener | undefined {
  const server = Object.values(world.machines ?? {}).find((each) => each.ip === ip);
  if (server?.database?.using === port && server.services?.[DATABASE] === 'Running') {
    return { ip, port, label: 'Database' };
  }
  return world.listeners?.find((entry) => entry.ip === ip && entry.port === port);
}

/** SQL Server's service, when a computer has only one of them. */
export const DATABASE = 'MSSQLSERVER';
