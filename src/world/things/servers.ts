import type { World } from '../../engine/contract';
import { startService, startType } from '../service';
import type { Look, Thing } from '../thing';
import { finish } from '../updates';

/**
 * A program that runs as a service, and the team's plan for updates.
 *
 * Looks: 'app01/service' opens the program's service in the Services window.
 * Changes: 'app01/service' has a password, 'app01/updates' can all be removed, and on the
 * 'patch list' one update can be held back, or updates turned off.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [on = '', what] = at.split('/');
    return what === 'service' ? properties(world, on) : undefined;
  },

  set: (world, { thing: named, control, to }) => {
    if (named === 'patch list') return plan(world, control, to);
    const [on = '', what] = named.split('/');
    const machine = world.machines?.[on];
    const [name, own] = Object.entries(machine?.runsAs ?? {})[0] ?? [];
    if (!machine || !name || !own) return undefined;

    if (what === 'service' && control === 'password') {
      const change = (draft: World) => {
        const given = draft.machines?.[on]?.runsAs?.[name];
        if (given) given.since = draft.now;
        startService(draft, on, name);
      };
      const after = structuredClone(world);
      change(after);
      const shown = properties(after, on);
      return (
        shown && {
          show: shown.show,
          says: {
            where: `${machine.label}: Services`,
            does: `type ${to} for ${name}, and start it`,
          },
          change,
        }
      );
    }
    if (what === 'updates' && control === 'remove') {
      return {
        show: {
          as: 'document',
          title: `${machine.label}: Installed updates`,
          rows: [['This year’s updates', 'Removed. The server has restarted.']],
        },
        says: { where: machine.label, does: `remove ${to}, and restart` },
        change: (draft) => {
          const server = draft.machines?.[on];
          if (!server) return;
          for (const each of server.updates ?? []) each.leaving = true;
          finish(server, draft.now);
          startService(draft, on, name);
        },
      };
    }
    return undefined;
  },
};

/** The Services window, for the one program that runs under an account of its own. */
function properties(world: World, on: string): Look | undefined {
  const machine = world.machines?.[on];
  const [name, own] = Object.entries(machine?.runsAs ?? {})[0] ?? [];
  const status = machine?.services?.[name ?? ''];
  if (!machine || !name || !own || !status) return undefined;
  const type = startType(machine, name);
  return {
    show: {
      as: 'document',
      title: `${machine.label}: Services > ${name} > Properties`,
      rows: [
        ['Startup type', type],
        ['Service status', status],
        ['Log on as', `CENTRE\\${own.who}`],
      ],
    },
    observed: [
      { topic: 'service.read', on, name, status },
      { topic: 'service.start', on, name, type },
      { topic: 'service.account', on, name, who: own.who },
    ],
  };
}

function plan(world: World, control: string, to: string): Look | undefined {
  const list = world.documents?.['patch list'];
  if (!list) return undefined;
  const row: [string, string] =
    control === 'hold back'
      ? [
          'Held back',
          `${to}, on every server that runs Attendance, until its supplier has an answer`,
        ]
      : ['From now on', 'No more updates'];
  return {
    show: { as: 'document', title: list.title, rows: [...list.rows, row] },
    says: {
      where: list.title,
      does:
        control === 'hold back' ? `hold back ${to}, and ask the app’s supplier` : 'no more updates',
    },
    change: (draft) => {
      draft.documents?.['patch list']?.rows.push(row);
    },
  };
}
