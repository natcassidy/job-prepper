import type { Machine, Row, World } from '../../engine/contract';
import { passwordsSeen } from '../commands/sessions';
import { eventsOn, type Logged } from '../events';
import { behind } from '../lockout';
import { when } from '../powershell/format';
import { controller, letsSignIn, plugged, whyRefused } from '../signin';
import type { Look, Thing } from '../thing';

/**
 * Signing in to a computer, and the windows that say why it won't let someone.
 *
 * Looks: 'room12/sign in as/dana', 'room12/sign-in rules', 'room12/network socket',
 * 'dc01/security log', 'room12/system log', 'caller/saved passwords' and 'mail01/mail log'.
 * Changes: 'room12/network socket' has a cable, and 'mail01/phones' has people.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [on = '', what = '', who = ''] = at.split('/');
    const machine = world.machines?.[on];
    return machine && looks[what]?.({ world, on, machine, who });
  },

  set: (world, { thing: named, control, to }) => {
    const [on = '', what = ''] = named.split('/');
    const machine = world.machines?.[on];
    if (!machine) return undefined;
    if (what === 'network socket' && control === 'cable') return moveCable(world, on, machine, to);
    if (what === 'phones' && to === 'removed') return takeOffPhone(on, control);
    return undefined;
  },
};

interface At {
  world: World;
  on: string;
  machine: Machine;
  who: string;
}

const looks: Record<string, (at: At) => Look | undefined> = {
  'sign in as': ({ world, on, machine, who }) => {
    const refused = whyRefused(world, machine, who);
    return {
      show: {
        as: 'document',
        title: `${machine.label}: the sign-in screen`,
        rows: [
          ['Who', `CENTRE\\${who}`],
          ['What happens', refused?.says ?? 'Signed in. The desktop opens.'],
        ],
      },
      observed: [
        {
          topic: 'pc.signed-in',
          on,
          who,
          ok: !refused,
          ...(refused && { why: refused.why }),
        },
      ],
    };
  },

  'sign-in rules': ({ world, on, machine }) => {
    const lets = letsSignIn(world, machine);
    return {
      show: {
        as: 'document',
        title: `${machine.label}: Local Security Policy > Local Policies > User Rights Assignment`,
        rows: [['Allow log on locally', lets.join(', ')]],
      },
      observed: [{ topic: 'rules.read', on, everyone: lets.includes('Users') }],
    };
  },

  'network socket': ({ world, on, machine }) => {
    const up = plugged(world, machine);
    return {
      show: {
        as: 'document',
        title: `${machine.label}: its network cable`,
        rows: [
          ['At the PC', `Pushed all the way in. The light beside it is ${up ? 'on' : 'off'}`],
          ['At the wall', `In the socket marked ${machine.socket}`],
        ],
      },
      observed: [
        { topic: 'link.read', on, up },
        { topic: 'socket.read', on, socket: machine.socket ?? '' },
      ],
    };
  },

  'security log': (at) => log(at, 'Security'),
  'system log': (at) => log(at, 'System'),

  'saved passwords': ({ on, machine }) => {
    const saved = machine.saved ?? [];
    return {
      show: {
        as: 'document',
        title: `${machine.label}: Credential Manager > Windows Credentials`,
        rows:
          saved.length === 0
            ? [['Windows Credentials', 'Nothing saved']]
            : saved.map(
                (each): Row => [
                  each.for,
                  `Modified ${each.since.slice(0, 10)}. User name: CENTRE\\${each.who}. Password: ••••••••`,
                ],
              ),
      },
      observed: [
        // This window dates what's saved, so it never leaves the question open, as cmdkey does.
        ...(saved.length === 0 ? passwordsSeen(on, machine) : []),
        ...saved.map((each) => ({
          topic: 'passwords.dated',
          on,
          for: each.for,
          since: each.since.slice(0, 10),
        })),
      ],
    };
  },

  'mail log': ({ world, on, machine }) => {
    const phones = (machine.phones ?? []).map((each) => ({
      ...each,
      ok: behind(controller(world)?.accounts?.[each.who], each.since) === 0,
    }));
    const people = [...new Set(phones.map(({ who }) => who))];
    const locked = (who: string) => controller(world)?.accounts?.[who]?.locked;
    return {
      show: {
        as: 'document',
        title: `${machine.label}: sign-ins from phones, last hour`,
        rows: phones.map(
          ({ who, phone, ok }): Row => [
            `${who}, ${phone}`,
            // A locked account refuses the right password too.
            ok
              ? `Accepted, every time${locked(who) ? ' until the account locked' : ''} (200)`
              : `Refused${locked(who) ? ', even while the account was open' : ', every time'}. The user name or password is incorrect (401.1, 1326)`,
          ],
        ),
      },
      observed: people.map((who) => {
        const theirs = phones.filter((each) => each.who === who);
        const refused = theirs.filter(({ ok }) => !ok).length;
        const how = refused === 0 ? 'none' : refused === theirs.length ? 'all' : 'some';
        return { topic: 'phones.read', on, who, refused: how };
      }),
    };
  },
};

function log({ world, on, machine }: At, which: Logged['log']): Look {
  const found = eventsOn(world, on).filter((each) => each.log === which);
  return {
    show: {
      as: 'log',
      title: `${machine.label}: Event Viewer > Windows Logs > ${which}`,
      events: found.map(({ at, id, from, message, rows }) => {
        const [says = '', ...more] = message.split('\n');
        return {
          at: when(at),
          id,
          from,
          says,
          rows: rows ?? more.map((line): Row => ['', line]),
        };
      }),
    },
    observed: found.flatMap(({ seen }) => (seen ? [seen] : [])),
  };
}

function moveCable(world: World, on: string, machine: Machine, to: string): Look | undefined {
  if (!world.sockets?.[to]) return undefined;
  return {
    says: { where: machine.label, does: `Move its network cable to the socket marked ${to}` },
    show: {
      as: 'document',
      title: machine.label,
      rows: [['Its network cable', `Now in the socket marked ${to}`]],
    },
    change: (draft) => {
      const moved = draft.machines?.[on];
      if (moved) moved.socket = to;
    },
  };
}

/** Every phone that still has a password from before the last change. The one that's right stays. */
function takeOffPhone(on: string, who: string): Look {
  return {
    says: {
      where: 'The phone itself: Settings > Accounts',
      does: `Remove ${who}’s work mail, if it has an old password`,
    },
    show: {
      as: 'document',
      title: 'Phones',
      rows: [[who, 'A phone with an old password doesn’t ask for mail any more']],
    },
    change: (draft) => {
      const server = draft.machines?.[on];
      const account = controller(draft)?.accounts?.[who];
      if (!server?.phones) return;
      server.phones = server.phones.filter(
        (each) => each.who !== who || behind(account, each.since) === 0,
      );
    },
  };
}
