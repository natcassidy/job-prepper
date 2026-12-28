import type { Machine, Show, World } from '../../engine/contract';
import { clean, plugged } from '../names';
import type { Thing } from '../thing';
import { shownBy, tests, timeOn } from '../trust';
import { answering, resolve } from '../vpn';

type Page = Extract<Show, { as: 'browser' }>;

/**
 * Opening a site on someone's computer: 'caller/browser/lms.centre.test' types the address, and
 * 'caller/link/welcome email' follows a link. Change: 'link/welcome email' has an address, and
 * advice beside it.
 *
 * The wording comes from Chromium's own strings (version 159), which Edge and Chrome build on.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [, on = '', how, what = ''] = /^([^/]+)\/(browser|link)\/(.+)$/.exec(at) ?? [];
    const machine = world.machines?.[on];
    if (!machine) return undefined;

    if (what === 'any-other-site') {
      const stopped = beforeAnySite(world, machine, 'www.example.com');
      if (stopped) {
        const { show, ...saw } = stopped;
        return { show, observed: [{ topic: 'site.opened', on, site: what, ...saw }] };
      }
      return {
        show: {
          as: 'browser',
          address: 'https://www.example.com',
          title: 'Example Domain',
          lines: ['The page opens straight away.'],
        },
        observed: [{ topic: 'site.opened', on, site: what, ok: true }],
      };
    }

    const host = how === 'link' ? world.links?.[what]?.host : what;
    if (!host) return undefined;
    const { show, ...saw } = open(world, machine, host);
    return {
      show,
      observed: [
        {
          topic: 'site.opened',
          on,
          site: clean(host),
          ...(how === 'link' ? { link: what } : { typed: true }),
          ...saw,
        },
      ],
    };
  },

  set: (world, { thing: named, control, to }) => {
    const [, id = ''] = /^link\/(.+)$/.exec(named) ?? [];
    const link = world.links?.[id];
    if (!link) return undefined;
    const address = control === 'address';
    return {
      says: { where: link.label, does: address ? `link to https://${to}` : `add “${to}”` },
      show: {
        as: 'document',
        title: link.label,
        rows: [address ? ['The link', `https://${to}`] : ['Added', to]],
      },
      change: (draft) => {
        const changed = draft.links?.[id];
        if (changed && address) changed.host = to;
      },
    };
  },
};

/** The same in one line, for a list of what somebody did. */
export function opens(world: World, machine: Machine, host: string): { ok: boolean; says: string } {
  const { show, ok } = open(world, machine, host);
  return { ok, says: ok ? show.lines.join(' ') : [show.title, show.code].join('. ') };
}

/** What stops every site on a computer, whichever one is asked for. */
function beforeAnySite(world: World, machine: Machine, host: string) {
  const address = `https://${host}`;
  if (!plugged(world, machine)) {
    const show: Page = {
      as: 'browser',
      address,
      title: 'No internet',
      lines: ['Try: Checking the network cables, modem, and router'],
      code: 'ERR_INTERNET_DISCONNECTED',
    };
    return { show, ok: false, error: 'offline' };
  }
  // The browser knows roughly when it was made, so it can tell that a clock is far behind.
  // https://source.chromium.org/chromium/chromium/src/+/main:components/ssl_errors/error_classification.cc
  const clock = Date.parse(`${timeOn(world, machine).slice(0, 16)}:00Z`);
  if (Date.parse(`${world.now.slice(0, 16)}:00Z`) - clock < 90 * 86_400_000) return undefined;
  const says = new Date(clock).toLocaleString('en-US', {
    dateStyle: 'full',
    timeStyle: 'medium',
    timeZone: 'UTC',
  });
  const show: Page = {
    as: 'browser',
    address,
    title: 'Your clock is behind',
    lines: [
      `A private connection to ${host} can’t be established because your computer’s date and time (${says}) are incorrect.`,
      'To establish a secure connection, your clock needs to be set correctly. This is because the certificates that websites use to identify themselves are only valid for specific periods of time.',
    ],
    code: 'NET::ERR_CERT_DATE_INVALID',
  };
  return { show, ok: false, answered: true, error: 'clock' };
}

function open(world: World, machine: Machine, host: string) {
  const stopped = beforeAnySite(world, machine, host);
  if (stopped) return stopped;
  const { addresses } = resolve(world, machine, host);
  const address = `https://${host}`;
  const ip = addresses.find((each) => answering(world, machine, each, 443)?.site === clean(host));
  const found = ip && answering(world, machine, ip, 443);
  if (!found) {
    const missing = addresses.length === 0;
    const show: Page = {
      as: 'browser',
      address,
      title: 'This site can’t be reached',
      lines: [
        missing ? `Check if there is a typo in ${host}.` : `${host} took too long to respond.`,
      ],
      code: missing ? 'DNS_PROBE_FINISHED_NXDOMAIN' : 'ERR_CONNECTION_TIMED_OUT',
    };
    return { show, ok: false, error: missing ? 'no address' : 'timed out' };
  }

  const problem = warning(world, machine, ip, host);
  if (problem) {
    const show: Page = {
      as: 'browser',
      address,
      title: 'Your connection is not private',
      lines: [
        `Attackers might be trying to steal your information from ${host} (for example, passwords, messages, or credit cards).`,
        `This server could not prove that it is ${host}${problem.because} This may be caused by a misconfiguration${problem.code === 'AUTHORITY_INVALID' ? ',' : ''} or an attacker intercepting your connection.`,
        ...(problem.also ? [problem.also] : []),
      ],
      code: `NET::ERR_CERT_${problem.code}`,
    };
    return { show, ok: false, answered: true, error: problem.code };
  }
  const show: Page = {
    as: 'browser',
    address,
    title: found.label,
    lines: ['The page opens. Welcome back.'],
  };
  return { show, ok: true, answered: true };
}

/**
 * The one problem a browser names. It reports the most serious: the issuer, then the name, then the
 * dates. A site without a certificate in the story has nothing wrong with it.
 * https://source.chromium.org/chromium/chromium/src/+/main:net/cert/cert_status_flags.cc
 */
function warning(world: World, machine: Machine, ip: string, host: string) {
  const certificate = shownBy(world, ip);
  const passes = tests(world, machine, ip, host);
  if (!certificate || !passes) return undefined;
  if (!passes.issuer) {
    return {
      code: 'AUTHORITY_INVALID',
      because:
        ' because it is using a security certificate that is not trusted by Chrome or your system configuration for web traffic encryption.',
    };
  }
  if (!passes.name) {
    return {
      code: 'COMMON_NAME_INVALID',
      because: `; its security certificate is from ${certificate.names[0]}.`,
    };
  }
  if (passes.dates) return undefined;
  const now = new Date(`${timeOn(world, machine).slice(0, 16)}:00Z`);
  const days = Math.floor((now.getTime() - Date.parse(`${certificate.notAfter}Z`)) / 86_400_000);
  const today = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return {
    code: 'DATE_INVALID',
    because: `; its security certificate expired ${days < 1 ? 'in the last day' : `${days + 1} days ago`}.`,
    also: `Your computer’s clock is currently set to ${today}. Does that look right? If not, you should correct your system’s clock and then refresh this page.`,
  };
}
