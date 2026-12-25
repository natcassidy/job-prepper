import type { Certificate, Machine, World } from '../engine/contract';
import { letsIn } from './firewall';
import { ask, listener, lookUp } from './names';

/**
 * Connecting to the centre from outside, over SSTP: a VPN that runs through an ordinary HTTPS
 * connection. So the server's certificate is checked first, and the password is sent only after that.
 * https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-sstp-based-vpn-connection-works
 */

/** The centre's own DNS server, which a connected laptop can ask. */
const INSIDE = '10.20.0.10';

/** Why a connection fails, by the number Windows gives it. */
export interface Failure {
  code: number;
  says: string;
  why: 'expired' | 'untrusted' | 'wrong name' | 'no address' | 'no answer';
}

/**
 * The words are Windows' own for each code. The certificate ones are also what `certutil -error`
 * and the event log's number stand for.
 * https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-to-debug-sstp-specific-connection-failures
 * https://learn.microsoft.com/en-us/windows/win32/rras/routing-and-remote-access-error-codes
 *
 * A real laptop can fail for other reasons too, such as not reaching the issuer's list of withdrawn
 * certificates (0x80092013). No ticket needs those yet.
 */
export const failures: Record<Failure['why'], Failure> = {
  expired: {
    why: 'expired',
    code: 0x800b0101,
    says: 'A required certificate is not within its validity period when verifying against the current system clock or the timestamp in the signed file.',
  },
  untrusted: {
    why: 'untrusted',
    code: 0x800b0109,
    says: 'A certificate chain processed, but terminated in a root certificate which is not trusted by the trust provider.',
  },
  'wrong name': {
    why: 'wrong name',
    code: 0x800b010f,
    says: 'The certificate’s CN name does not match the passed value.',
  },
  'no address': {
    why: 'no address',
    code: 868,
    says: 'The remote connection was not made because the name of the remote access server did not resolve.',
  },
  'no answer': {
    why: 'no answer',
    code: 0x800704c9,
    says: 'The remote computer refused the network connection.',
  },
};

/** The event log writes these codes as ordinary signed numbers: -2146762495 is 0x800B0101. */
export function decimal(code: number): number {
  return code | 0;
}

/** What a computer thinks the time is. */
export function timeOn(world: World, machine: Machine): string {
  return machine.clock ?? world.now;
}

/** The certificate a server shows to anyone who connects to it on port 443. */
export function shownBy(world: World, ip: string): Certificate | undefined {
  const server = Object.values(world.machines ?? {}).find((each) => each.ip === ip);
  return server?.certificates?.find((each) => each.thumbprint === server.vpnService?.using);
}

/** The three tests. Each is separate, and a certificate has to pass them all. */
export function tests(world: World, machine: Machine, certificate: Certificate, asked: string) {
  const time = timeOn(world, machine);
  return {
    name: certificate.names.some((name) => name.toLowerCase() === asked.toLowerCase()),
    dates: (certificate.notBefore ?? '') <= time && time <= certificate.notAfter,
    issuer: !!machine.trustedRoots?.some(({ subject }) => subject === certificate.issuer),
  };
}

/** Tries to connect. Nothing means it worked. */
export function whyNot(world: World, machine: Machine): Failure | undefined {
  const { server = '' } = machine.vpn ?? {};
  const [ip] = lookUp(world, machine, server).addresses;
  if (!ip) return failures['no address'];
  const certificate = listener(world, ip, 443) && shownBy(world, ip);
  if (!certificate) return failures['no answer'];
  const passes = tests(world, machine, certificate, server);
  if (!passes.issuer) return failures.untrusted;
  if (!passes.dates) return failures.expired;
  return passes.name ? undefined : failures['wrong name'];
}

/** Writes down a failed connection, the way Windows does, so the log can never disagree. */
export function tryAndLog(world: World, on: string, at: string) {
  const machine = world.machines?.[on];
  const failed = machine && whyNot(world, machine);
  if (failed) machine.failures = [{ at, code: failed.code }, ...(machine.failures ?? [])];
}

/** True when a computer can use what's inside the centre: it's there, or its VPN gets it there. */
export function isInside(world: World, machine: Machine): boolean {
  return !machine.away || (!!machine.vpn && !whyNot(world, machine));
}

/** Finds a name the way Windows apps do. A connected VPN brings the centre's own names with it. */
export function resolve(world: World, machine: Machine, name: string) {
  const found = lookUp(world, machine, name);
  if (found.addresses.length > 0 || !machine.away || !isInside(world, machine)) return found;
  return ask(world, INSIDE, name);
}

/** What answers at an address and port, from where this computer is. Addresses in 10.x are inside. */
export function answering(world: World, machine: Machine, ip: string, port: number) {
  if (ip.startsWith('10.') && !isInside(world, machine)) return undefined;
  if (!letsIn(world, machine, ip, port)) return undefined;
  return listener(world, ip, port);
}
