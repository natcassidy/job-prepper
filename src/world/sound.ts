import type { Action, SoundDevice, SoundRoom } from '../engine/contract';
import type { Control } from './room';

/**
 * How a voice gets from the front of the room to people in a call, and how theirs comes back. The
 * things in the room read and change this, the drawing shows it, and what the students say they hear
 * comes from the same place, so a meter and a person can't disagree.
 *
 * The room's mixer cancels echo in what its own mics hear, and the call app leaves that to it. That's
 * what makers of room systems advise: one canceller, not two.
 * https://help.qsys.com/Content/Application_Integration/AEC/AEC_Troubleshooting.htm
 */

/** Where the owner's voice has got to. Each is only true if the ones before it are. */
export function voiceAt({ mic, mixer, call }: SoundRoom) {
  const radio = mic.battery === 'good';
  const mixerGets = radio && !mic.muted;
  const laptopGets = mixerGets && mixer.laptop.mic > 0;
  return {
    radio, // the receiver hears the mic, whether or not anyone is talking
    mixerGets,
    speakers: mixerGets && mixer.speakers.mic > 0,
    laptopGets,
    call: laptopGets && call.mic === 'Room 12',
  };
}

export type Voice = 'clear' | 'twice' | 'far away' | 'nothing';
export type Echo = 'none' | 'quieter' | 'clear';

/**
 * How the owner sounds to people in the call. Another laptop in the room is somebody else's as far as
 * the call knows, so it plays the owner too, a beat late. The mic hears that and sends it out again.
 */
export function voice(room: SoundRoom): Voice {
  if (voiceAt(room).call) return room.guest?.sound ? 'twice' : 'clear';
  // The laptop's own mic is on the lectern, and hears the whole room from there.
  return room.call.mic === 'Laptop' ? 'far away' : 'nothing';
}

/** How loud the students are in the room, from 0 to 10. */
export function studentsInRoom({ mixer, call, studentsMuted }: SoundRoom): number {
  if (studentsMuted) return 0;
  return call.speakers === 'Room 12' ? mixer.speakers.call : 0;
}

/**
 * How much of their own voice comes back to people in the call. There are three ways round the
 * mixer's canceller: something it doesn't know about plays them, a mic it doesn't handle hears them,
 * or their sound is sent straight back without being in the air at all.
 */
export function echo(room: SoundRoom): Echo {
  const { mixer, call, guest } = room;
  const level = studentsInRoom(room);
  const byAir: Echo = level === 0 ? 'none' : level < 5 ? 'quieter' : 'clear';
  // What plays the call here, and isn't the mixer's to cancel.
  const others = guest?.sound || call.speakers === 'Laptop';
  if (room.studentsMuted) return 'none';
  if (call.mic === 'Laptop') return others ? 'clear' : byAir;
  if (call.mic !== 'Room 12') return 'none';
  if (mixer.laptop.call > 0) return 'clear';
  if (!voiceAt(room).laptopGets) return 'none';
  if (others) return 'clear';
  return mixer.cancels ? 'none' : byAir;
}

/** The room with its mics muted at the mixer, as they are for a test. */
export function micsMuted(room: SoundRoom): SoundRoom {
  const { mixer } = room;
  return { ...room, mixer: { ...mixer, laptop: { ...mixer.laptop, mic: 0 } } };
}

export const devices: SoundDevice[] = ['Room 12', 'Laptop', 'Headset'];

/** As the laptop lists them. */
export function deviceName(device: SoundDevice): string {
  return { 'Room 12': 'Room 12 (USB)', Laptop: 'The laptop’s own', Headset: 'Headset (Bluetooth)' }[
    device
  ];
}

/** In the middle of a sentence, where it isn't a name on a screen. */
const midway = (device: SoundDevice) =>
  device === 'Laptop' ? 'the laptop’s own mic' : deviceName(device);

export const parts = [
  'mic',
  'receiver',
  'mixer',
  'speakers',
  'laptop',
  'students',
  'back',
] as const;
export type Part = (typeof parts)[number];

export const partNames: Record<Part, string> = {
  mic: 'Clip-on mic',
  receiver: 'Mic receiver',
  mixer: 'Mixer',
  speakers: 'Room speakers',
  laptop: 'Laptop',
  students: 'Remote students',
  back: 'Back row',
};

type SoundControl = Omit<Control, 'part'> & { part: Part };

const look = (part: Part, label: string, at: string = part): SoundControl => ({
  part,
  label,
  action: { do: 'look', at: `sound/${at}` },
});
const set = (part: Part, label: string, control: string, to: string): SoundControl => ({
  part,
  label,
  action: { do: 'set', thing: `sound/${part}`, control, to },
});

/** Everything that can be looked at or worked, whether or not it helps. */
export const controls: SoundControl[] = [
  look('mic', 'Look at its light and its switch'),
  look('mic', 'Hold its power button', 'mic/power'),
  look('mic', 'Have the spare mic tried instead', 'mic/spare'),
  set('mic', 'Put in fresh batteries', 'batteries', 'fresh'),
  set('mic', 'Slide its switch to mute', 'mute', 'on'),
  set('mic', 'Slide its switch away from mute', 'mute', 'off'),
  look('receiver', 'Watch it while someone talks'),
  look('mixer', 'Read its levels while someone talks'),
  look('mixer', 'Mute the mics, have a student talk, then unmute', 'mixer/muted'),
  set('mixer', 'Turn the mic up to 7 in TO LAPTOP', 'mic to laptop', '7'),
  set('mixer', 'Turn the mic down to 0 in TO LAPTOP', 'mic to laptop', '0'),
  set('mixer', 'Turn the call up to 7 in TO LAPTOP', 'call to laptop', '7'),
  set('mixer', 'Turn the call down to 0 in TO LAPTOP', 'call to laptop', '0'),
  set('mixer', 'Turn the call up to 7 in TO SPEAKERS', 'call to speakers', '7'),
  set('mixer', 'Turn the call down to 2 in TO SPEAKERS', 'call to speakers', '2'),
  look('speakers', 'Ask who can hear them', 'speakers'),
  look('laptop', 'Open the call’s sound settings', 'laptop/call'),
  look('laptop', 'Watch the laptop’s own sound settings while someone talks', 'laptop/levels'),
  look('laptop', 'Open the list of people', 'laptop/people'),
  look('laptop', 'Leave the call and join again', 'laptop/rejoin'),
  look('laptop', 'Use the laptop’s own mic for a moment', 'laptop/own-mic'),
  ...devices.map((device) =>
    set('laptop', `Set the call’s microphone to ${midway(device)}`, 'microphone', device),
  ),
  set('laptop', 'Set the call’s speakers to Room 12 (USB)', 'speakers', 'Room 12'),
  set('laptop', 'Set the call’s speakers to the laptop’s own', 'speakers', 'Laptop'),
  look('students', 'Ask what they hear'),
  look('students', 'Ask one of them to put headphones on', 'students/headphones'),
  look('students', 'Ask them to stay muted unless they’re talking', 'students/hold'),
  set('students', 'Mute them for the whole class', 'muted', 'all'),
  look('back', 'See who’s there'),
  set('back', 'Have any laptop there turn its sound off', 'laptop sound', 'off'),
];

/** The controls to offer now. A headset nobody has can't be chosen. */
export function controlsNow(room: SoundRoom): SoundControl[] {
  return controls.filter(
    ({ action }) => action.do === 'look' || action.to !== 'Headset' || room.headset,
  );
}

/** Which part an action is about, if it's about the sound at all. */
export function partOf(action: Action): Part | undefined {
  const name = action.do === 'look' ? action.at : action.do === 'set' ? action.thing : '';
  const [, part] = /^sound\/(\w+)/.exec(name) ?? [];
  return parts.find((each) => each === part);
}
