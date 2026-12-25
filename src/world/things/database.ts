import type { Listener, Machine, Row, World } from '../../engine/contract';
import { allows } from '../firewall';
import { DATABASE } from '../names';
import type { Thing } from '../thing';
import { answering, resolve } from '../vpn';

/**
 * A site that needs a database on another server, and what stands between the two.
 *
 * Looks: 'caller/sign-in/lms.centre.test', the site's own log at 'lms01/site log', and
 * 'db01/firewall'. Change: 'db01/database' has a port.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [, on = '', what, site = ''] =
      /^([^/]+)\/(sign-in|site log|firewall)(?:\/(.+))?$/.exec(at) ?? [];
    const machine = world.machines?.[on];
    if (!machine) return undefined;
    if (what === 'sign-in') return signIn(world, on, machine, site);
    if (what === 'site log') return siteLog(world, on, machine);
    return what === 'firewall' && machine.firewall ? inboundRules(world, on, machine) : undefined;
  },

  set: (world, { thing: named, control, to }) => {
    const [, on = ''] = /^([^/]+)\/database$/.exec(named) ?? [];
    const machine = world.machines?.[on];
    if (!machine?.database || control !== 'port') return undefined;
    return {
      says: {
        where: `${machine.label}, SQL Server Configuration Manager > SQL Server Network Configuration > Protocols for ${DATABASE} > TCP/IP > IP Addresses > IPAll`,
        does: `set TCP Port to ${to}`,
      },
      show: {
        as: 'document',
        title: machine.label,
        rows: [['TCP Port', `Set to ${to}. SQL Server reads it when it starts`]],
      },
      change: (draft) => {
        const database = draft.machines?.[on]?.database;
        if (database) database.port = Number(to);
      },
    };
  },
};

/** True when the server that runs a site can reach its database. */
function hasDatabase(world: World, { ip, needs }: Listener): boolean {
  const server = Object.values(world.machines ?? {}).find((each) => each.ip === ip);
  const [at] = needs && server ? resolve(world, server, needs.name).addresses : [];
  return !!(needs && server && at && answering(world, server, at, needs.port));
}

function signIn(world: World, on: string, machine: Machine, site: string) {
  const found = resolve(world, machine, site)
    .addresses.map((ip) => answering(world, machine, ip, 443))
    .find((entry) => entry?.site === site);
  if (!found) return undefined;
  const ok = hasDatabase(world, found);
  return {
    show: {
      as: 'browser' as const,
      address: `https://${site}/login`,
      title: found.label,
      lines: ok
        ? ['Signed in. Your courses are listed here.']
        : ['Sorry, you can’t sign in right now.', 'The site can’t connect to the database.'],
    },
    observed: [{ topic: 'site.signed-in', on, site, ok }],
  };
}

/**
 * The words are what .NET says when it can't get to SQL Server at all. A refused password reads
 * differently: “Login failed for user”.
 * https://learn.microsoft.com/en-us/troubleshoot/sql/database-engine/connect/network-related-or-instance-specific-error-occurred-while-establishing-connection
 */
function siteLog(world: World, on: string, machine: Machine) {
  const site = world.listeners?.find((each) => each.ip === machine.ip && each.needs);
  if (!site?.needs) return undefined;
  const ok = hasDatabase(world, site);
  const rows: Row[] = [
    ['Database', `${site.needs.name}, port ${site.needs.port}`],
    [
      `Last sign-in, ${world.now.slice(11)}`,
      ok
        ? 'Connected to the database, and logged in to it.'
        : 'A network-related or instance-specific error occurred while establishing a connection to SQL Server. The server was not found or was not accessible.',
    ],
  ];
  return {
    show: { as: 'document' as const, title: `${machine.label}: the site’s own log`, rows },
    observed: [{ topic: 'site.log', on, ok }],
  };
}

function inboundRules(world: World, on: string, machine: Machine) {
  const { on: isOn = false, lets = [] } = machine.firewall ?? {};
  const rows: Row[] = isOn
    ? [
        ...lets.map(
          ({ name, port, about, from }): Row => [
            name,
            `Lets in ${port ? `TCP port ${port}` : about}, from ${from ?? 'any computer'}`,
          ],
        ),
        ['Anything else', 'Dropped, without a reply'],
      ]
    : [['Windows Defender Firewall', 'Off. Nothing is stopped']];
  // Who should be able to get to the database here: the servers whose sites need it.
  const needed = (world.listeners ?? []).flatMap(({ ip, needs }) =>
    needs && resolve(world, machine, needs.name).addresses.includes(machine.ip)
      ? [{ from: ip, port: needs.port }]
      : [],
  );
  return {
    show: {
      as: 'document' as const,
      title: `${machine.label}: Windows Defender Firewall, Inbound Rules`,
      rows,
    },
    // With the firewall off there are no rules to read, for or against.
    observed: (isOn ? needed : []).map(({ from, port }) => ({
      topic: 'firewall.read',
      on,
      from,
      port,
      open: lets.some((rule) => allows(rule, from, port)),
    })),
  };
}
