import type { DisplayMode, Observation, VideoRoom } from '../../engine/contract';
import { same } from '../../engine/same';
import { type Control, controls, modes, onScreen, partNames, picture, screensFound } from '../room';
import type { Look, Thing } from '../thing';

/**
 * Everything in a video classroom. Looks are 'room/panel' and so on. Trying something and putting
 * it back counts as a look, because the room ends up as it was.
 */
export const thing: Thing = {
  look: (world, at) => {
    const { room } = world;
    const [, what = ''] = /^room\/(.+)$/.exec(at) ?? [];
    const found = room && looks[what]?.(room);
    return found && { ...found, ...say({ do: 'look', at }) };
  },

  set: (world, action) => {
    const { room } = world;
    const { thing, control, to } = action;
    const [, part = ''] = /^room\/(\w+)$/.exec(thing) ?? [];
    const change = changes[`${part} ${control}`];
    if (!room || !change?.allows.includes(to)) return undefined;
    const said = say(action);
    const title = said.says?.does ?? '';
    const after = structuredClone(room);
    // Windows has nowhere to send a picture until it finds a second screen.
    if (part !== 'laptop' || screensFound(room) === 2) change.make(after, to);
    if (same(after, room)) {
      const { rows, observed = [] } = change.already(room);
      return {
        ...said,
        minutes: change.minutes,
        show: { as: 'document', title, rows: [['Nothing changes', rows]] },
        observed,
      };
    }
    return {
      ...said,
      minutes: change.minutes,
      show: {
        as: 'document',
        title,
        rows: [
          ['Now', change.now(after)],
          ['On the big screen', onScreen(after, room.owner)],
        ],
      },
      observed: [seen(after)],
      change: (draft) => {
        if (draft.room) change.make(draft.room, to);
      },
    };
  },
};

/** The same words the control has, for the fix cards and the review. */
function say(action: Control['action']): Pick<Look, 'says'> {
  const found = controls.find((each) => same(each.action, action));
  return found ? { says: { where: partNames[found.part], does: found.label } } : {};
}

interface Change {
  minutes: number;
  allows: string[];
  make: (room: VideoRoom, to: string) => void;
  now: (room: VideoRoom) => string;
  /** What someone finds out by setting it to what it already was. */
  already: (room: VideoRoom) => { rows: string; observed?: Observation[] };
}

const changes: Record<string, Change> = {
  'laptop display mode': {
    minutes: 0.5,
    allows: modes,
    make: (room, to) => {
      room.laptop.mode = to as DisplayMode;
    },
    now: (room) => `It’s set to ${room.laptop.mode}`,
    already: (room) => ({
      rows:
        screensFound(room) === 2
          ? `It was already set to ${room.laptop.mode}`
          : 'The laptop finds only its own screen, so there’s nowhere to send a picture',
      observed: [displays(room)],
    }),
  },
  'panel input': {
    minutes: 0.5,
    allows: ['1', '2'],
    make: (room, to) => {
      room.panel.input = to as '1' | '2';
    },
    now: (room) => `${room.panel.input} is lit`,
    already: (room) => ({
      rows: `${room.panel.input} was already lit`,
      observed: [panel(room)],
    }),
  },
  'cable in use': {
    minutes: 1,
    allows: ['first', 'spare'],
    make: (room, to) => {
      if (room.cable.name !== to) swap(room);
    },
    now: (room) =>
      room.cable.name === 'spare'
        ? 'The spare is in at both ends, and the first cable is out'
        : 'The first cable is in at both ends, and the spare is back in the drawer',
    already: () => ({ rows: 'That cable was already in' }),
  },
  'cable socket': {
    minutes: 1,
    allows: ['1', '2'],
    make: (room, to) => {
      room.laptop.pluggedInto = to as '1' | '2';
    },
    now: (room) =>
      room.laptop.pluggedInto === '2'
        ? 'It’s in socket 2. You had to unplug the room’s own PC to do it'
        : 'It’s in socket 1, and the room’s own PC is in 2',
    already: (room) => ({
      rows: `It was already in socket ${room.laptop.pluggedInto}`,
      observed: [{ topic: 'room.plug', into: room.laptop.pluggedInto }],
    }),
  },
  'projector source': {
    minutes: 0.5,
    allows: ['HDMI', 'VGA'],
    make: (room, to) => {
      room.projector.source = to as 'HDMI' | 'VGA';
    },
    now: (room) =>
      room.projector.source === 'HDMI'
        ? 'It’s on HDMI, where the wall panel is plugged in'
        : 'It’s on VGA, and nothing is plugged in there',
    already: (room) => ({
      rows: `It was already on ${room.projector.source}`,
      observed: [projectorReady(room)],
    }),
  },
};

const cableNames = { first: 'first cable', spare: 'spare cable' };

function swap(room: VideoRoom) {
  [room.cable, room.spare] = [room.spare, room.cable];
}

function displays(room: VideoRoom): Observation {
  const screens = screensFound(room);
  return {
    topic: 'room.displays',
    screens,
    mode: screens === 2 ? room.laptop.mode : 'none',
    sending: screens === 2 && room.laptop.mode !== 'PC screen only',
  };
}

function projectorReady({ projector }: VideoRoom): Observation {
  return {
    topic: 'room.projector',
    ready: projector.power === 'on' && projector.source === 'HDMI' && !projector.muted,
  };
}

/** Which button is lit, and what's plugged into the socket under it. */
function panel({ panel, laptop }: VideoRoom): Observation {
  const from = panel.input === laptop.pluggedInto ? 'laptop' : panel.input === '2' ? 'room PC' : '';
  return { topic: 'room.panel', input: panel.input, from };
}

/** What the wall shows. `ok` when there's anything there for a class to look at. */
function seen(room: VideoRoom): Observation {
  const { from, screen } = picture(room);
  return { topic: 'room.picture', from, screen, ok: screen === 'a picture' };
}

/** Something tried and then put back. The drawing shows it while it lasts. */
function tried(room: VideoRoom, what: string, during: VideoRoom) {
  const now = picture(during);
  const works = now.screen === 'a picture';
  const helped = works && picture(room).screen !== 'a picture';
  return { topic: 'room.tried', what, works, helped };
}

const looks: Record<string, (room: VideoRoom) => Look> = {
  screen: (room) => ({
    minutes: 0, // everyone in the room can see it
    show: { as: 'document', title: 'Big screen', rows: [['It shows', onScreen(room, room.owner)]] },
    observed: [seen(room)],
  }),

  'laptop/displays': (room) => {
    const screens = screensFound(room);
    return {
      minutes: 0.5,
      show: {
        as: 'document',
        title: `${room.owner}’s laptop, display settings`,
        rows: [
          ['Screens it finds', screens === 2 ? 'Two: its own, and one more' : 'One: its own'],
          // With nothing attached there's nothing for the setting to do, so it isn't shown.
          ...(screens === 2
            ? [['Windows key + P is set to', room.laptop.mode] as [string, string]]
            : []),
        ],
      },
      observed: [displays(room)],
    };
  },

  'cable/ends': (room) => ({
    minutes: 0.5,
    show: {
      as: 'document',
      title: 'HDMI cable',
      rows: [
        ['At the laptop', 'In firmly'],
        ['At the wall', `In firmly, in the socket marked ${room.laptop.pluggedInto}`],
        ['Along its length', 'No damage you can see'],
      ],
    },
    observed: [{ topic: 'room.plug', into: room.laptop.pluggedInto }],
  }),

  'cable/reseat': (room) => {
    // A failing cable makes contact for a moment, but only shows it if the rest of the way is clear.
    const flash =
      !room.cable.good &&
      picture({ ...room, cable: { ...room.cable, good: true } }).screen === 'a picture';
    return {
      minutes: 0.5,
      show: {
        as: 'document',
        title: 'Unplugged, and plugged back in',
        rows: [
          [
            'On the big screen',
            flash
              ? 'The picture comes up for a moment, then “No signal” again'
              : `${onScreen(room, room.owner)}, the same as before`,
          ],
        ],
      },
      observed: [{ topic: 'room.reseated', flash }],
    };
  },

  'cable/spare': (room) => {
    const during = structuredClone(room);
    swap(during);
    return {
      minutes: 1,
      show: {
        as: 'document',
        title: `The ${cableNames[during.cable.name]}`,
        rows: [
          [`With the ${cableNames[during.cable.name]} in`, onScreen(during, room.owner)],
          [`With the ${cableNames[room.cable.name]} back`, onScreen(room, room.owner)],
        ],
        room: during,
      },
      observed: [tried(room, 'spare', during)],
    };
  },

  panel: (room) => ({
    minutes: 0.5,
    show: {
      as: 'document',
      title: 'Wall panel',
      rows: [
        ['Buttons', '1 and 2, each above a socket with the same number'],
        ['Button lit', `${room.panel.input} is lit`],
        ['Socket 2', room.laptop.pluggedInto === '2' ? 'The laptop' : 'The room’s own PC'],
      ],
    },
    observed: [panel(room)],
  }),

  pc: (room) => {
    const during = structuredClone(room);
    during.pc.awake = true;
    during.panel.input = '2';
    return {
      minutes: 3,
      show: {
        as: 'document',
        title: 'The room’s own PC',
        rows: [
          ['What you did', 'Woke it, signed in and pressed 2 on the wall panel'],
          ['On the big screen', onScreen(during, room.owner)],
          ['Afterwards', 'It can all go back the way you found it'],
        ],
        room: during,
      },
      observed: [tried(room, 'room PC', during)],
    };
  },

  projector: (room) => {
    const { power, source, muted } = room.projector;
    return {
      minutes: 0.5,
      show: {
        as: 'document',
        title: 'Projector',
        rows: [
          ['Light', power === 'on' ? 'Steady, so it’s on and has no fault to report' : 'Off'],
          ['Source', `${source}. The wall panel is plugged into HDMI`],
          ['Picture mute', muted ? 'On' : 'Off'],
        ],
      },
      observed: [projectorReady(room)],
    };
  },

  'projector/restart': (room) => ({
    minutes: 4, // it has to cool down before it starts again, and then warm up
    show: {
      as: 'document',
      title: 'Turned off, cooled down, turned on, warmed up',
      rows: [['On the big screen', `${onScreen(room, room.owner)}, the same as before`]],
    },
    observed: [{ topic: 'room.restarted', helped: false }],
  }),
};
