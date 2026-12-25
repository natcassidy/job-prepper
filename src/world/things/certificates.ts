import type { Certificate, World } from '../../engine/contract';
import { listener } from '../names';
import type { Thing } from '../thing';
import { pathBack, shownBy, tests, timeOn } from '../trust';
import { resolve } from '../vpn';

/**
 * Certificates away from the console.
 *
 * Look: 'caller/certificate/lms.centre.test', or a link in place of the name, opens the one that
 * server shows. Changes: 'lms01/certificates' gets a new one, and 'lms01/site' is told which to use.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [, on = '', what = ''] = /^([^/]+)\/certificate\/(.+)$/.exec(at) ?? [];
    const machine = world.machines?.[on];
    if (!machine) return undefined;
    const name = world.links?.[what]?.host ?? what;
    const [ip = ''] = resolve(world, machine, name).addresses;
    const certificate = listener(world, ip, 443) && shownBy(world, ip);
    const passes = tests(world, machine, ip, name);
    if (!certificate || !passes) return undefined;

    const path = pathBack(world, machine, ip, certificate);
    // The window has nothing to say about a wrong name, because it isn't told which one was asked for.
    const warning = !passes.issuer
      ? 'Windows does not have enough information to verify this certificate.'
      : !passes.dates
        ? 'This certificate has expired or is not yet valid.'
        : undefined;
    return {
      show: {
        as: 'certificate',
        ...(warning && { warning }),
        issuedTo: certificate.names[0] ?? plain(certificate.subject),
        issuedBy: plain(certificate.issuer),
        validFrom: (certificate.notBefore ?? '').slice(0, 10),
        validTo: certificate.notAfter.slice(0, 10),
        asked: name,
        today: timeOn(world, machine).slice(0, 10),
        trust: path
          ? path.between.length === 0
            ? 'It’s on the list of issuers it trusts'
            : `It leads back to ${plain(path.root.subject)}, on the list of issuers it trusts`
          : isRoot(world, certificate.issuer)
            ? 'It isn’t on the list of issuers it trusts'
            : 'Certification Path: “The issuer of this certificate could not be found.”',
      },
      observed: [{ topic: 'cert.shown', on, ...passes }],
    };
  },

  set: (world, { thing: named, control, to }) => {
    const [on = '', part] = named.split('/');
    const machine = world.machines?.[on];
    if (part === 'certificates' && control === 'request' && machine) {
      return {
        says: {
          where: `${machine.label}, as administrator`,
          does: `make a request with certreq for ${to}, send it to Centre Issuing CA, and install what comes back`,
        },
        show: {
          as: 'document',
          title: machine.label,
          rows: [
            ['New certificate', `Made out to ${to}. Whatever it’s for has to be told to use it`],
          ],
        },
        change: (draft) => {
          const server = draft.machines?.[on];
          if (server) server.certificates = [...(server.certificates ?? []), issue(draft, to)];
        },
      };
    }
    if (part === 'site' && control === 'certificate' && machine?.webCertificate) {
      const newest = [...(machine.certificates ?? [])].sort((a, b) =>
        b.notAfter.localeCompare(a.notAfter),
      )[0];
      return {
        says: {
          where: `${machine.label}, Internet Information Services (IIS) Manager > Sites > Learning site > Bindings > https > Edit`,
          does: `Under SSL certificate, choose the one with the ${to} end date`,
        },
        show: {
          as: 'document',
          title: machine.label,
          rows: [['SSL certificate', `Good until ${newest?.notAfter.slice(0, 10)}`]],
        },
        change: (draft) => {
          const server = draft.machines?.[on];
          if (server && newest) server.webCertificate = newest.thumbprint;
        },
      };
    }
    return undefined;
  },
};

/** 'CN=Centre CA, DC=centre' as a person would say it. */
const plain = (subject: string) => subject.replace(/^CN=/, '').replace(/,.*$/, '');

/** True for an issuer that vouches for itself, on any computer that has heard of it. */
function isRoot(world: World, issuer: string): boolean {
  return Object.values(world.machines ?? {}).some((each) =>
    each.trustedRoots?.some(({ subject }) => subject === issuer),
  );
}

/** A new certificate from the centre's own issuer, good for two years. */
function issue({ now, machines }: World, name: string): Certificate {
  const issuer = Object.values(machines ?? {}).flatMap((each) => each.certificates ?? [])[0]
    ?.issuer;
  return {
    subject: `CN=${name}`,
    names: [name],
    issuer: issuer ?? '',
    notBefore: now,
    notAfter: `${Number(now.slice(0, 4)) + 2}${now.slice(4)}:00`,
    thumbprint: 'E92B07C4D1586FA33B7E0C9A41D26F85B0173CDE',
  };
}
