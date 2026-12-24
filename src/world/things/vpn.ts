import type { Certificate, World } from '../../engine/contract';
import { listener, lookUp } from '../names';
import type { Thing } from '../thing';
import { shownBy, tests, timeOn, whyNot } from '../vpn';

/**
 * The VPN away from the console.
 *
 * Looks: 'caller/vpn' tries to connect, and 'caller/certificate/vpn.centre.test' opens the
 * certificate that server shows. Changes: a new certificate on the server, which one its VPN service
 * uses, and a laptop's clock.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [, on = '', what, name = ''] = /^([^/]+)\/(vpn|certificate)(?:\/(.+))?$/.exec(at) ?? [];
    const machine = world.machines?.[on];
    if (!machine) return undefined;

    if (what === 'vpn' && machine.vpn) {
      const failure = whyNot(world, machine);
      const { name: called } = machine.vpn;
      return {
        show: {
          as: 'document',
          title: `${machine.label}, Settings > Network & internet > VPN`,
          rows: failure
            ? [
                [called, `Can’t connect to ${called}`],
                ['It says', failure.says],
              ]
            : [[called, 'Connected']],
        },
        observed: [{ topic: 'vpn.tried', on, ok: !failure, ...(failure && { why: failure.why }) }],
      };
    }

    const [ip = ''] = lookUp(world, machine, name).addresses;
    const certificate = listener(world, ip, 443) && shownBy(world, ip);
    if (what !== 'certificate' || !certificate) return undefined;
    const passes = tests(world, machine, certificate, name);
    // The window has nothing to say about a wrong name, because it isn't told which one was asked for.
    const warning = !passes.issuer
      ? 'Windows does not have enough information to verify this certificate.'
      : !passes.dates
        ? 'This certificate has expired or is not yet valid.'
        : undefined;
    const plain = (subject: string) => subject.replace(/^CN=/, '').replace(/,.*$/, '');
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
        trust: passes.issuer
          ? 'It’s on the list of issuers it trusts'
          : 'It isn’t on the list of issuers it trusts',
      },
      observed: [{ topic: 'cert.shown', on, ...passes }],
    };
  },

  set: (world, { thing, control, to }) => {
    const [on = '', part] = thing.split('/');
    const machine = world.machines?.[on];
    const change = changes[`${part} ${control}`];
    if (!machine || !change) return undefined;
    const { where, does, now } = change;
    return {
      says: { where: `${machine.label}, ${where}`, does: does(to) },
      show: { as: 'document', title: machine.label, rows: [['Now', now(to)]] },
      change: (draft) => change.make(draft, on, to),
    };
  },
};

interface Change {
  where: string; // the window it's done in
  does: (to: string) => string;
  now: (to: string) => string;
  make: (draft: World, on: string, to: string) => void;
}

const changes: Record<string, Change> = {
  'certificates request': {
    where: 'Certificates (Local Computer) > Personal',
    does: (to) => `All Tasks > Request New Certificate, made out to ${to}`,
    now: (to) => `There’s a new certificate made out to ${to}. The VPN service isn’t using it yet`,
    make: (draft, on, to) => {
      const server = draft.machines?.[on];
      if (server) server.certificates = [...(server.certificates ?? []), issue(draft, to)];
    },
  },
  'rras certificate': {
    where: 'Routing and Remote Access > the server’s Properties > Security',
    does: (to) => `Under SSL Certificate Binding, choose the new certificate for ${to}`,
    now: (to) =>
      `The new certificate for ${to} is chosen. The service picks it up when it restarts`,
    make: (draft, on, to) => {
      const server = draft.machines?.[on];
      const newest = server?.certificates?.findLast(({ names }) => names.includes(to));
      if (server?.vpnService && newest) server.vpnService.chosen = newest.thumbprint;
    },
  },
  'clock date': {
    where: 'Settings > Time & language > Date & time',
    does: (to) => `Turn off “Set time automatically”, then set the date to ${to}`,
    now: (to) => `This laptop thinks it’s ${to}`,
    make: (draft, on, to) => {
      const machine = draft.machines?.[on];
      if (machine) machine.clock = `${to}${draft.now.slice(10)}`;
    },
  },
};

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
