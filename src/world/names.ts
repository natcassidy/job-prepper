import type { Machine, World } from '../engine/contract';

export interface Answer {
  addresses: string[]; // empty when nobody knows the name
  ttl: number;
  from: 'hosts' | 'saved' | 'server';
}

/**
 * Finds a name the way Windows apps do: the PC's own list, its saved answers, then the DNS server.
 * Windows describes the saved answers as coming first, but it loads the hosts file into them, so a
 * line in that file always wins.
 * https://learn.microsoft.com/troubleshoot/windows-client/networking/troubleshoot-dns-client-resolution-issues
 */
export function resolve(world: World, machine: Machine, name: string): Answer {
  const own = pick(machine.hosts, name);
  if (own) return { addresses: [own], ttl: 0, from: 'hosts' };
  const saved = pick(machine.dnsCache, name);
  if (saved) return { addresses: [saved.address], ttl: saved.ttl, from: 'saved' };
  return ask(world, dnsServers(machine)[0], name);
}

/** The DNS servers a PC asks. Ones typed in by hand win over what the network hands out. */
export function dnsServers(machine: Machine): string[] {
  return machine.dnsSet ?? machine.dns;
}

/** Asks one DNS server, skipping everything the PC knows by itself. */
export function ask(world: World, server: string | undefined, name: string): Answer {
  const record = pick(world.dnsServers?.[server ?? '']?.records, name);
  return { addresses: record?.addresses ?? [], ttl: record?.ttl ?? 0, from: 'server' };
}

/** Names ignore case and a dot at the end. */
export function clean(name: string): string {
  return name.toLowerCase().replace(/\.$/, '');
}

function pick<T>(from: Record<string, T> | undefined, name: string): T | undefined {
  return from && Object.hasOwn(from, clean(name)) ? from[clean(name)] : undefined;
}

/** What answers at an address and port, if anything does. */
export function listener(world: World, ip: string, port: number) {
  return world.listeners?.find((entry) => entry.ip === ip && entry.port === port);
}
