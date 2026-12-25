import type { Certificate, Machine, World } from '../engine/contract';

/**
 * Whether a computer believes a certificate. One set of rules for browsers, the VPN and the windows
 * that show a certificate, so they can't disagree.
 */

/** What a computer thinks the time is. */
export function timeOn(world: World, machine: Machine): string {
  return machine.clock ?? world.now;
}

function serverAt(world: World, ip: string): Machine | undefined {
  return Object.values(world.machines ?? {}).find((each) => each.ip === ip);
}

/** The certificate a server shows to anyone who connects to it on port 443. */
export function shownBy(world: World, ip: string): Certificate | undefined {
  const server = serverAt(world, ip);
  const chosen = server?.vpnService?.using ?? server?.webCertificate;
  return server?.certificates?.find((each) => each.thumbprint === chosen);
}

/**
 * The certificates between a server's own and a root this computer trusts, or nothing when there's
 * a gap. A server sends the ones in between that it has in its Intermediate store, and the computer
 * fills in from its own. Nobody sends a root: the computer has it already, or it doesn't trust it.
 *
 * A browser can also fetch a missing one over plain HTTP, if the certificate says where. The
 * centre's certificates only give an address inside its directory, so nothing here can.
 * https://learn.microsoft.com/en-us/windows/win32/api/schannel/ns-schannel-sch_cred_public_certchain
 * https://datatracker.ietf.org/doc/html/rfc8446#section-4.4.2
 */
export function pathBack(world: World, machine: Machine, ip: string, certificate: Certificate) {
  const between = [...(serverAt(world, ip)?.intermediates ?? []), ...(machine.intermediates ?? [])];
  const path: Certificate[] = [];
  let next = certificate;
  while (path.length < 5) {
    const { issuer } = next;
    const root = machine.trustedRoots?.find(({ subject }) => subject === issuer);
    if (root) return { between: path, root };
    const found = between.find(({ subject }) => subject === issuer);
    if (!found) return undefined;
    path.push(found);
    next = found;
  }
  return undefined;
}

/** The three tests. Each is separate, and a certificate has to pass them all. */
export function tests(world: World, machine: Machine, ip: string, asked: string) {
  const certificate = shownBy(world, ip);
  if (!certificate) return undefined;
  const time = timeOn(world, machine);
  return {
    name: certificate.names.some((name) => name.toLowerCase() === asked.toLowerCase()),
    dates: (certificate.notBefore ?? '') <= time && time <= certificate.notAfter,
    issuer: !!pathBack(world, machine, ip, certificate),
  };
}
