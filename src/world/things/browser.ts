import type { Show } from '../../engine/contract';
import type { Thing } from '../thing';
import { answering, resolve } from '../vpn';

/**
 * Opening a site on someone's computer: 'caller/browser/lms.centre.test'.
 *
 * The wording comes from Chromium's own strings (version 159), which Edge and Chrome build on.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [, on = '', site = ''] = /^([^/]+)\/browser\/(.+)$/.exec(at) ?? [];
    const machine = world.machines?.[on];
    if (!machine) return undefined;

    const opened = (extra: Record<string, string | boolean>) => [
      { topic: 'site.opened', on, site, ...extra },
    ];
    if (site === 'any-other-site') {
      return {
        show: {
          as: 'browser',
          address: 'https://www.example.com',
          title: 'Example Domain',
          lines: ['The page opens straight away.'],
        },
        observed: opened({ ok: true }),
      };
    }

    const { addresses } = resolve(world, machine, site);
    const found = addresses
      .map((ip) => answering(world, machine, ip, 443))
      .find((entry) => entry?.site === site);
    if (found) {
      return {
        show: {
          as: 'browser',
          address: `https://${site}`,
          title: found.label,
          lines: ['The page opens. Welcome back.'],
        },
        observed: opened({ ok: true }),
      };
    }
    const unreachable = (line: string, code: string): Show => ({
      as: 'browser',
      address: `https://${site}`,
      title: 'This site can’t be reached',
      lines: [line],
      code,
    });
    return addresses.length === 0
      ? {
          show: unreachable(`Check if there is a typo in ${site}.`, 'DNS_PROBE_FINISHED_NXDOMAIN'),
          observed: opened({ ok: false, error: 'no address' }),
        }
      : {
          show: unreachable(`${site} took too long to respond.`, 'ERR_CONNECTION_TIMED_OUT'),
          observed: opened({ ok: false, error: 'timed out' }),
        };
  },
};
