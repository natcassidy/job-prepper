import type { Machine, World } from '../../engine/contract';
import { clockAfterPowerCut, type SignIn, signIn } from '../domain';
import { plugged } from '../names';
import type { Thing } from '../thing';

/**
 * A PC you can walk up to.
 *
 * Look: 'room12/windows/dana' is Dana signing in to Windows there, 'room12/cable' is where its
 * network cable goes, and 'room12/restart' switches it off at the wall and on again.
 * Set: 'room12/cable' has a socket, 'room12/clock' a time, and 'room12/administrator' someone to
 * tell its password to.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [on = '', what, who] = at.split('/');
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

    if (what === 'restart' && machine.socket) {
      const clock = clockAfterPowerCut(world, machine);
      const next = signIn(world, machine, 'priya');
      const right = clock === world.now;
      return {
        show: {
          as: 'document',
          title: `${machine.label}, after the power has been off`,
          rows: [
            ['Its clock', inFull(clock)],
            ['Priya signs in', arrives(next)],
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

function arrives(result: SignIn): string {
  return result.ok ? 'The desktop opens' : result.says;
}

/** '2026-09-25T08:40' as the corner of the screen and the sign-in page put it, in one. */
function inFull(time: string): string {
  const date = new Date(`${time.slice(0, 16)}:00Z`);
  return date.toLocaleString('en-CA', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' });
}
