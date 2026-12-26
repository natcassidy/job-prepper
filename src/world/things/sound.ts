import type { Amount, Observation, Show, SoundDevice, SoundRoom } from '../../engine/contract';
import { same } from '../../engine/same';
import {
  controls,
  deviceName,
  devices,
  type Echo,
  echo,
  micsMuted,
  partNames,
  studentsInRoom,
  type Voice,
  voice,
  voiceAt,
} from '../sound';
import type { Look, Thing } from '../thing';

/**
 * Everything to do with sound in a classroom with a call. Looks are 'sound/mixer' and so on. Nothing
 * here plays a sound: meters are drawn and put in words, and people say what they hear. As with the
 * projector, trying something and putting it back is a look.
 */
export const thing: Thing = {
  look: (world, at) => {
    const { sound } = world;
    const [, what = ''] = /^sound\/(.+)$/.exec(at) ?? [];
    const found = sound && looks[what]?.(sound);
    return found && { ...found, ...say({ do: 'look', at }) };
  },

  set: (world, action) => {
    const { sound } = world;
    const { thing, control, to } = action;
    const [, part = ''] = /^sound\/(\w+)$/.exec(thing) ?? [];
    const change = changes[`${part} ${control}`];
    if (!sound || !change?.allows.includes(to)) return undefined;
    if (to === 'Headset' && !sound.headset) return undefined;
    const said = say(action);
    const title = said.says?.does ?? '';
    const after = structuredClone(sound);
    change.make(after, to);
    const nothing = same(after, sound);
    return {
      ...said,
      minutes: change.minutes,
      show: {
        as: 'document',
        title,
        rows: nothing ? [['Nothing changes', change.already(sound, to)]] : change.now(after, to),
      },
      ...(!nothing && {
        change: (draft) => {
          if (draft.sound) change.make(draft.sound, to);
        },
      }),
    };
  },
};

/** The same words the control has, for the fix cards and the review. */
function say(action: (typeof controls)[number]['action']): Pick<Look, 'says'> {
  const found = controls.find((each) => same(each.action, action));
  return found ? { says: { where: partNames[found.part], does: found.label } } : {};
}

const moves = (yes: boolean) => (yes ? 'Moves' : 'Stays still');
const outOf10 = (name: string, level: number): Amount => ({
  name,
  says: `${level} of 10`,
  full: level / 10,
});
const document = (title: string, rows: [string, string][]): Show => ({
  as: 'document',
  title,
  rows,
});

const heard: Record<Voice, string> = {
  clear: 'Clear',
  twice: 'It comes twice, the second one fainter and a beat late',
  'far away': 'It’s there, but it sounds far away',
  nothing: 'Nothing at all',
};
const back: Record<Echo, string> = {
  none: 'Doesn’t come back',
  quieter: 'Still comes back, only quieter',
  clear: 'Comes back a moment later',
};

interface Change {
  minutes: number;
  allows: string[];
  make: (room: SoundRoom, to: string) => void;
  now: (room: SoundRoom, to: string) => [string, string][];
  already: (room: SoundRoom, to: string) => string;
}

/** A level on the mixer, turned up or down. */
function level(
  name: string,
  set: (room: SoundRoom, to: number) => void,
  and?: (room: SoundRoom) => [string, string],
): Change {
  return {
    minutes: 0.5,
    allows: ['0', '2', '7'],
    make: (room, to) => set(room, Number(to)),
    now: (room, to) => [[name, `${to} of 10`], ...(and ? [and(room)] : [])],
    already: (_, to) => `It was already at ${to}`,
  };
}

const changes: Record<string, Change> = {
  'mic batteries': {
    minutes: 1,
    allows: ['fresh'],
    make: (room) => {
      room.mic.battery = 'good';
    },
    now: (room) => [
      ['Its light', light(room)],
      ['On the receiver', `The radio signal comes up to 5 bars`],
    ],
    already: () => 'It works the same with fresh batteries as it did with the old ones',
  },
  'mic mute': {
    minutes: 0.5,
    allows: ['on', 'off'],
    make: (room, to) => {
      room.mic.muted = to === 'on';
    },
    now: (room) => [['Its light', light(room)]],
    already: (_, to) => (to === 'on' ? 'It was already on mute' : 'It wasn’t on mute'),
  },
  'mixer mic to laptop': level(
    'Clip-on mic, TO LAPTOP',
    (room, to) => {
      room.mixer.laptop.mic = to;
    },
    (room) => ['The laptop’s level for Room 12 (USB)', moves(voiceAt(room).laptopGets)],
  ),
  'mixer call to laptop': level('The call, TO LAPTOP', (room, to) => {
    room.mixer.laptop.call = to;
  }),
  'mixer call to speakers': level(
    'The call, TO SPEAKERS',
    (room, to) => {
      room.mixer.speakers.call = to;
    },
    (room) => ['In the room', students(room)],
  ),
  'laptop microphone': {
    minutes: 0.5,
    allows: devices,
    make: (room, to) => {
      room.call.mic = to as SoundDevice;
    },
    now: (room) => [['The call’s microphone', deviceName(room.call.mic)]],
    already: (room) => `The call was already using ${deviceName(room.call.mic)}`,
  },
  'laptop speakers': {
    minutes: 0.5,
    allows: ['Room 12', 'Laptop'],
    make: (room, to) => {
      room.call.speakers = to as SoundRoom['call']['speakers'];
    },
    now: (room) => [['The call’s speakers', deviceName(room.call.speakers)]],
    already: (room) => `The call was already using ${deviceName(room.call.speakers)}`,
  },
  'students muted': {
    minutes: 0.5,
    allows: ['all'],
    make: (room) => {
      room.studentsMuted = true;
    },
    now: () => [['The students', 'All muted. None of them can say anything']],
    already: () => 'They were all muted already',
  },
  'back laptop sound': {
    minutes: 0.5,
    allows: ['off'],
    make: ({ guest }) => {
      if (guest) guest.sound = false;
    },
    now: ({ guest }) => [[`${guest?.whose}’s laptop`, 'Its mic is off, and now its sound is too']],
    already: ({ guest }) =>
      guest ? 'Its sound was off already' : 'Nobody at the back has a laptop in the call',
  },
};

function light({ mic }: SoundRoom): string {
  if (mic.battery === 'flat') return 'Dark';
  return mic.muted ? 'Amber' : 'Green';
}

function students(room: SoundRoom): string {
  const loud = studentsInRoom(room);
  if (room.studentsMuted) return 'They’re all muted, so the room hears nothing from them';
  if (loud === 0) return 'The remote students can’t be heard';
  return loud < 5 ? 'The remote students are quiet' : 'The remote students are easy to hear';
}

/** Something tried and then put back. */
const tried = (what: string, works: boolean): Observation => ({
  topic: 'sound.tried',
  what,
  works,
});

const looks: Record<string, (room: SoundRoom) => Look> = {
  mic: (room) => ({
    minutes: 0.5,
    show: document('Clip-on mic', [
      ['Light', light(room)],
      ['Switch', room.mic.muted ? 'On mute' : 'Not on mute'],
      ['On the label', 'Green: ready. Amber: muted. Red: battery low'],
    ]),
    observed: [{ topic: 'sound.mic', light: light(room) }],
  }),

  'mic/power': (room) => {
    const starts = room.mic.battery === 'good';
    return {
      minutes: 0.5,
      show: document('You hold its power button', [
        [
          'Its light',
          starts
            ? `It goes dark. You hold it again, and it comes back ${light(room).toLowerCase()}`
            : 'It blinks red, and goes dark again',
        ],
      ]),
      observed: [{ topic: 'sound.power', starts }],
    };
  },

  'mic/spare': (room) => {
    const works = room.call.mic === 'Room 12';
    return {
      minutes: 1,
      show: document(`${room.owner} talks into the spare mic`, [
        ['From the room’s speakers', `${room.owner}’s voice`],
        ['The students hear', works ? `${room.owner}, clearly` : 'Still nothing'],
      ]),
      observed: [tried('spare', works)],
    };
  },

  receiver: (room) => {
    const { radio, mixerGets } = voiceAt(room);
    return {
      minutes: 0.5,
      show: {
        as: 'amounts',
        title: `Mic receiver, while ${room.owner} talks`,
        rows: [
          { name: 'Radio signal', says: radio ? '5 bars of 5' : 'No bars', full: radio ? 1 : 0 },
          { name: 'Sound', says: moves(mixerGets), full: mixerGets ? 0.6 : 0 },
        ],
      },
      observed: [{ topic: 'sound.receiver', radio, sound: mixerGets }],
    };
  },

  mixer: (room) => {
    const { mixer, owner } = room;
    const { mixerGets } = voiceAt(room);
    return {
      minutes: 0.5,
      show: {
        as: 'amounts',
        title: `Mixer, while ${owner} talks`,
        about: 'The first row is a meter. The others are knobs, and show where they’re set.',
        rows: [
          {
            name: 'Clip-on mic, coming in',
            says: moves(mixerGets),
            full: mixerGets ? 0.6 : 0,
          },
          outOf10('Clip-on mic, TO SPEAKERS', mixer.speakers.mic),
          outOf10('Clip-on mic, TO LAPTOP', mixer.laptop.mic),
          outOf10('The call, TO SPEAKERS', mixer.speakers.call),
          outOf10('The call, TO LAPTOP', mixer.laptop.call),
          { name: 'Echo cancelling, on the mics', says: mixer.cancels ? 'On' : 'Off' },
        ],
      },
      observed: [
        {
          topic: 'sound.mixer',
          arrives: mixerGets,
          sends: mixer.laptop.mic > 0,
          returns: mixer.laptop.call > 0,
          cancels: mixer.cancels,
        },
      ],
    };
  },

  'mixer/muted': (room) => {
    const during = micsMuted(room);
    const comesBack = echo(during) !== 'none';
    const reaches = voice(during) !== 'nothing';
    const meter = room.mixer.laptop.call > 0;
    return {
      minutes: 1,
      show: document('With the room’s mics muted, a student talks', [
        ['The student', comesBack ? 'Still hears themselves' : 'Doesn’t hear themselves now'],
        [
          `${room.owner}, to the students`,
          reaches ? 'They can still hear the room, from far away' : 'Silent',
        ],
        ['The mixer’s meter for TO LAPTOP', moves(meter)],
        ['Afterwards', 'You unmute the mics'],
      ]),
      observed: [{ topic: 'sound.muted', echo: comesBack, voice: reaches, meter }],
    };
  },

  speakers: (room) => {
    const { speakers } = voiceAt(room);
    return {
      minutes: 0.5,
      show: document('The room’s speakers', [
        [
          `${room.owner}’s voice`,
          speakers
            ? 'It comes out of them'
            : 'It doesn’t come out of them. The back row hears it only through the air',
        ],
        ['The remote students', students(room)],
      ]),
      observed: [{ topic: 'sound.speakers', voice: speakers, students: studentsInRoom(room) >= 5 }],
    };
  },

  'laptop/call': ({ call, owner }) => ({
    minutes: 0.5,
    show: document(`The call’s sound settings, on ${owner}’s laptop`, [
      ['Microphone', deviceName(call.mic)],
      ['Speakers', deviceName(call.speakers)],
      ['Echo cancelling', 'Off here, because the room’s mixer does it'],
    ]),
    observed: [{ topic: 'sound.call', mic: call.mic, speakers: call.speakers }],
  }),

  'laptop/levels': (room) => {
    const { laptopGets } = voiceAt(room);
    return {
      minutes: 0.5,
      show: {
        as: 'amounts',
        title: `More sound settings, on the Recording tab, while ${room.owner} talks`,
        about: 'It opens from Settings > System > Sound. Each microphone has a meter beside it.',
        rows: [
          { name: deviceName('Room 12'), says: moves(laptopGets), full: laptopGets ? 0.6 : 0 },
          { name: deviceName('Laptop'), says: 'Moves a little', full: 0.15 },
          ...(room.headset ? [{ name: deviceName('Headset'), says: 'Stays still', full: 0 }] : []),
        ],
      },
      observed: [{ topic: 'sound.levels', room: laptopGets }],
    };
  },

  'laptop/people': ({ owner, guest }) => ({
    minutes: 0.5,
    show: document('People in the call', [
      [owner, 'Mic on'],
      ...(guest ? [[guest.whose, 'Mic off'] as [string, string]] : []),
      ['Nine students', 'All of them at home'],
    ]),
    observed: [{ topic: 'sound.people', fromRoom: guest ? 2 : 1, muted: false }],
  }),

  'laptop/rejoin': (room) => ({
    minutes: 2,
    show: document('You leave the call, and join again', [
      ['The settings', 'They come back as they were'],
      [`${room.owner}’s voice, to the students`, heard[voice(room)]],
      ['Their own voice', back[echo(room)]],
    ]),
    observed: [{ topic: 'sound.rejoined', helped: false }],
  }),

  'laptop/own-mic': ({ owner }) => ({
    minutes: 0.5,
    show: document(`The call on the laptop’s own mic, with ${owner} right beside it`, [
      ['The students hear', `${owner}, clearly`],
      [`When ${owner} steps away from it`, `They hardly hear ${owner} any more`],
      ['When a student talks', 'They hear themselves. This mic hears the room’s speakers too'],
    ]),
    observed: [tried('own mic', true)],
  }),

  students: (room) => ({
    minutes: 0.5,
    show: document('The remote students', [
      [`${room.owner}’s voice`, heard[voice(room)]],
      [
        'Their own voice',
        room.studentsMuted ? 'They can’t say anything. They’re all muted' : back[echo(room)],
      ],
    ]),
    observed: [
      { topic: 'sound.heard', voice: voice(room), echo: echo(room), muted: !!room.studentsMuted },
    ],
  }),

  'students/headphones': (room) => {
    const hears = echo(room) !== 'none';
    return {
      minutes: 1,
      show: document('One student puts headphones on, and talks', [
        ['Their own voice', back[echo(room)]],
      ]),
      observed: [{ topic: 'sound.headphones', echo: hears }],
    };
  },

  'students/hold': (room) => ({
    minutes: 0.5,
    show: document('The students stay muted, and unmute to talk', [
      [
        `While ${room.owner} talks`,
        voice(room) === 'twice'
          ? `Their own voices are quiet. They still hear ${room.owner} twice`
          : 'Nobody hears an echo',
      ],
      [
        'While a student talks',
        echo(room) === 'none'
          ? 'Nobody hears an echo'
          : 'That student still hears themselves, and the others hear them twice',
      ],
    ]),
    observed: [tried('hold', true), { topic: 'sound.hold', echo: echo(room) !== 'none' }],
  }),

  back: ({ back: who, guest }) => ({
    minutes: 0.5,
    show: document('The back row', [
      ['Who’s there', who],
      [
        'Laptops in the call',
        guest
          ? `${guest.whose}’s. Its mic is off, and its sound is ${guest.sound ? 'on, quite loud' : 'off'}`
          : 'None',
      ],
    ]),
    observed: [{ topic: 'sound.back', guest: !!guest, sound: !!guest?.sound }],
  }),
};
