import type { ReactNode } from 'react';
import type { SoundRoom } from '../../engine/contract';
import type { Run } from '../../engine/run';
import {
  deviceName,
  echo,
  type Part,
  partNames,
  parts,
  studentsInRoom,
  voice,
  voiceAt,
} from '../../world/sound';
import { useMedia } from '../parts/useMedia';
import type { Drawing } from './Room';
import styles from './Room.module.css';

/** The voice's way from the front of the room to people in a call, and theirs back into the room. */
export function soundDrawing(run: Run, room: SoundRoom): Drawing<Part> {
  const looked = seen(run);
  const levels = !looked.has('laptop') && saw(run.log, 'sound.levels');
  return {
    parts,
    names: partNames,
    state: (part) =>
      part === 'students' ? students(run, room) : state(part, room, looked.has(part), levels),
    art: (part) => <Art part={part} room={room} known={looked.has(part)} />,
    wires: <Wires />,
    about: `The room. ${room.owner} wears a clip-on mic, which reaches its receiver by radio. The receiver goes into the mixer. The mixer feeds the room’s speakers, and the laptop that has the call. The call’s own sound comes back from the laptop into the mixer.`,
    caption:
      'Between the mixer and the laptop there are two cables. One takes the room’s sound to the call, and the other brings the call’s sound back.',
  };
}

/** The parts someone has looked at closely, or set themselves. The rest say so. */
function seen(run: Run): Set<Part> {
  const topics: Record<string, Part> = {
    'sound.mic': 'mic',
    'sound.receiver': 'receiver',
    'sound.mixer': 'mixer',
    'sound.speakers': 'speakers',
    'sound.call': 'laptop',
    'sound.back': 'back',
  };
  const looked = run.log
    .flatMap((entry) => entry.shown)
    .flatMap((one) => one.observed)
    .flatMap(({ topic }) => topics[topic] ?? []);
  const set = run.fixes
    .flatMap((each) => each.actions)
    .flatMap((action) => (action.do === 'set' ? [action.thing.replace('sound/', '') as Part] : []));
  return new Set<Part>([...looked, ...set]);
}

const saw = (log: Run['log'], topic: string) =>
  log.some(({ shown }) =>
    shown.some(({ observed }) => observed.some((one) => one.topic === topic)),
  );

/** `levels` is true when the laptop's own meters are all that anyone has looked at there. */
function state(
  part: Exclude<Part, 'students'>,
  room: SoundRoom,
  known: boolean,
  levels: boolean,
): string {
  const at = voiceAt(room);
  if (part === 'laptop' && levels) {
    return `${deviceName('Room 12')} ${at.laptopGets ? 'moves' : 'stays still'}`;
  }
  if (!known) return 'Not looked at';
  switch (part) {
    case 'mic':
      if (!at.radio) return 'Its light is off';
      return room.mic.muted ? 'On mute' : 'Its light is green';
    case 'receiver':
      return at.radio ? 'Radio: 5 bars' : 'Radio: no bars';
    case 'mixer':
      return `To laptop: mic ${room.mixer.laptop.mic}, call ${room.mixer.laptop.call}`;
    case 'speakers':
      if (!at.speakers) return `No voice from ${room.owner}`;
      if (room.studentsMuted) return 'Nothing from the students';
      return studentsInRoom(room) < 5 ? 'The students are faint' : 'Everyone comes out of them';
    case 'laptop':
      return `Mic: ${deviceName(room.call.mic)}`;
    case 'back':
      if (!room.guest) return 'No laptops';
      return `${room.guest.whose}’s laptop: sound ${room.guest.sound ? 'on' : 'off'}`;
  }
}

/**
 * What the students said in the chat is no secret. But once something has been changed, only asking
 * them again tells you: the drawing mustn't give the answer before the learner has looked.
 */
function students(run: Run, room: SoundRoom): string {
  if (run.changedAt > 0 && !saw(run.log.slice(run.changedAt), 'sound.heard')) {
    return 'Not asked since your change';
  }
  if (room.studentsMuted) return 'All muted';
  if (voice(room) === 'nothing') return `They can’t hear ${room.owner}`;
  if (echo(room) !== 'none') {
    return voice(room) === 'far away'
      ? `${room.owner} sounds far away, and they hear themselves`
      : 'They hear themselves';
  }
  if (voice(room) === 'twice') return `They hear ${room.owner} twice`;
  return voice(room) === 'clear' ? `They hear ${room.owner}` : `${room.owner} sounds far away`;
}

const wide = {
  radio: 'M12 28H37',
  wire: 'M37 28H62M62 25H87M62 31H87M62 28V78',
  call: 'M87 28V78',
};
const tall = {
  radio: 'M25 11V37',
  wire: 'M25 37V63M25 61H76V37M25 65H79V37M25 63V89',
  call: 'M76 37V11',
};

/** Solid is a cable. Dashed goes through the air, or over the internet. */
function Wires() {
  const narrow = useMedia('(max-width: 699px)');
  const lines = narrow ? tall : wide;
  return (
    <svg
      className={styles.wires}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path className={styles.air} d={lines.radio} />
      <path d={lines.wire} />
      <path className={styles.air} d={lines.call} />
    </svg>
  );
}

function Art(props: { part: Part; room: SoundRoom; known: boolean }) {
  return (
    <svg viewBox="0 0 64 40" width="64" height="40" aria-hidden="true">
      {inside(props.part, props.known && voiceAt(props.room).radio)}
    </svg>
  );
}

/** What each part looks like. `sending` is true once the mic is known to be on. */
function inside(part: Part, sending: boolean): ReactNode {
  switch (part) {
    case 'mic':
      return (
        <>
          <path d="M10 4v8M6 8h8" />
          <circle cx="10" cy="7" r="4" />
          <path d="M10 12c0 14 8 20 24 14" />
          <rect x="34" y="8" width="20" height="28" rx="3" />
          <circle cx="44" cy="15" r="2.5" className={sending ? styles.lit : undefined} />
        </>
      );
    case 'receiver':
      return (
        <>
          <path d="M10 18 5 3M54 18l5-15" />
          <rect x="4" y="18" width="56" height="18" rx="3" />
          {[0, 1, 2, 3, 4].map((bar) => (
            <rect
              key={bar}
              x={14 + bar * 8}
              y={31 - bar * 2}
              width="4"
              height={2 + bar * 2}
              className={sending ? styles.lit : undefined}
            />
          ))}
        </>
      );
    case 'mixer':
      return (
        <>
          <rect x="6" y="2" width="52" height="36" rx="3" />
          {[0, 1, 2, 3].map((slider) => (
            <path key={slider} d={`M${15 + slider * 11.5} 8v24`} />
          ))}
          {[24, 14, 20, 28].map((y, slider) => (
            <rect
              // biome-ignore lint/suspicious/noArrayIndexKey: four sliders, always in this order
              key={slider}
              x={11 + slider * 11.5}
              y={y - 2.5}
              width="8"
              height="5"
              className={styles.lit}
            />
          ))}
        </>
      );
    case 'speakers':
      return (
        <>
          {[8, 36].map((x) => (
            <g key={x}>
              <rect x={x} y="2" width="20" height="36" rx="2" />
              <circle cx={x + 10} cy="25" r="7" />
              <circle cx={x + 10} cy="10" r="3" />
            </g>
          ))}
        </>
      );
    case 'laptop':
      return (
        <>
          <rect x="10" y="2" width="44" height="28" rx="3" />
          <path d="M3 33h58l-4 5H7zM32 2v28M10 16h44" />
        </>
      );
    case 'students':
      return (
        <>
          {[6, 26, 46].map((x) => (
            <g key={x}>
              <rect x={x - 3} y="6" width="18" height="26" rx="2" />
              <circle cx={x + 6} cy="16" r="4" />
              <path d={`M${x} 32c0-8 12-8 12 0`} />
            </g>
          ))}
        </>
      );
    case 'back':
      return (
        <>
          {[10, 32, 54].map((x) => (
            <g key={x}>
              <circle cx={x} cy="12" r="5" />
              <path d={`M${x - 9} 34c0-16 18-16 18 0z`} />
            </g>
          ))}
        </>
      );
  }
}
