import type { Machine, Row, World } from '../../engine/contract';
import { clockAfterPowerCut, controller, type SignIn, signIn } from '../domain';
import { plugged } from '../names';
import type { Thing } from '../thing';
import { opens } from './browser';

/**
 * A PC you can walk up to.
 *
 * Look: 'room12/windows/dana' is Dana signing in to Windows there, 'room12/cable' is where its
 * network cable goes. 'room12/start/dana/lms.centre.test' is Dana signing in and opening that site,
 * and 'room12/restart/marcus' switches it off at the wall and on again before he signs in.
 * Set: 'room12/cable' has a socket, 'room12/clock' a time, and 'room12/administrator' someone to
 * tell its password to.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [on = '', what, who = '', site = ''] = at.split('/');
    const machine = world.machines?.[on];
    if (!machine) return undefined;

    if (what === 'windows' && who) {
      const { says, ...saw } = signIn(world, machine, who);
      return {
        show: {
          as: 'document',
          title: `${machine.label}: signing in to Windows`,
          rows: [
            ['User name', `CENTRE\\${who}`],
            ['Windows says', saw.ok ? `${says}. Then the desktop opens` : says],
            [
              'Network icon',
              plugged(world, machine)
                ? 'Connected'
                : 'A globe with a line through it: not connected',
            ],
          ],
        },
        observed: [{ topic: 'windows.signed-in', on, who, ...saw }],
      };
    }

    if (what === 'cable' && machine.socket) {
      const live = plugged(world, machine);
      return {
        show: {
          as: 'document',
          title: `Behind the ${machine.label}`,
          rows: [
            [
              'Network cable',
              `From the PC to wall socket ${machine.socket}. Pushed in at both ends`,
            ],
            ['Light by the PC’s network socket', live ? 'On, and flickering' : 'Off'],
          ],
        },
        observed: [{ topic: 'cable.read', on, socket: machine.socket, live }],
      };
    }

    if (what === 'start' && who && site) {
      const windows = signIn(world, machine, who);
      const page = opens(world, machine, site);
      return {
        show: {
          as: 'document',
          title: `${machine.label}: ${name(world, who)} starts work`,
          rows: [
            ['Signing in', arrives(windows)],
            ...(windows.ok ? [[`https://${site}`, page.says] satisfies Row] : []),
          ],
        },
        observed: [{ topic: 'pc.used', on, who, ok: windows.ok && page.ok }],
      };
    }

    if (what === 'restart' && who) {
      const clock = clockAfterPowerCut(world, machine);
      const next = signIn(world, machine, who);
      const right = clock === world.now;
      return {
        show: {
          as: 'document',
          title: `${machine.label}, after the power has been off`,
          rows: [
            ['Its clock', inFull(clock)],
            [`${name(world, who)} signs in`, arrives(next)],
          ],
        },
        observed: [{ topic: 'pc.restarted', on, right, ok: right && next.ok && !next.saved }],
      };
    }
    return undefined;
  },

  set: (world, { thing: named, control, to }) => {
    const [on = '', what] = named.split('/');
    const machine = world.machines?.[on];
    if (!machine) return undefined;
    const change = (alter: (pc: Machine, draft: World) => void) => (draft: World) => {
      const pc = draft.machines?.[on];
      if (pc) alter(pc, draft);
    };

    if (what === 'cable' && control === 'socket') {
      return {
        says: { where: machine.label, does: `move its network cable to wall socket ${to}` },
        show: {
          as: 'document',
          title: `Behind the ${machine.label}`,
          rows: [['Network cable', `Now in wall socket ${to}`]],
        },
        change: change((pc) => {
          pc.socket = to;
        }),
      };
    }
    if (what === 'clock' && control === 'time') {
      return {
        says: {
          where: `${machine.label}, Settings > Time & language > Date & time`,
          does: 'under “Set the date and time manually”, choose Change, and enter the right ones',
        },
        show: { as: 'document', title: machine.label, rows: [['Its clock', inFull(world.now)]] },
        change: change((pc) => {
          delete pc.clock;
        }),
      };
    }
    if (what === 'administrator' && control === 'password for') {
      return {
        says: {
          where: machine.label,
          does: `tell ${to} the password of the PC’s own administrator`,
        },
        show: {
          as: 'document',
          title: machine.label,
          rows: [['Who knows its administrator password', `Support, and ${to}`]],
        },
        change: change((pc) => {
          pc.adminGivenTo = to;
        }),
      };
    }
    return undefined;
  },
};

function name(world: World, who: string): string {
  return controller(world)?.accounts?.[who]?.name ?? who;
}

function arrives(result: SignIn): string {
  return result.ok ? 'The desktop opens' : result.says;
}

/** '2026-09-25T08:40' as the corner of the screen and the sign-in page put it, in one. */
function inFull(time: string): string {
  const date = new Date(`${time.slice(0, 16)}:00Z`);
  return date.toLocaleString('en-CA', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' });
}
