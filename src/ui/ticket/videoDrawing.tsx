import type { ReactNode } from 'react';
import type { Observation, VideoRoom } from '../../engine/contract';
import type { Run } from '../../engine/run';
import {
  onScreen,
  type Part,
  partNames,
  parts as partsOfRoom,
  picture,
  screensFound,
} from '../../world/room';
import { useMedia } from '../parts/useMedia';
import type { Drawing } from './Room';
import styles from './Room.module.css';

/** The picture's way from a laptop to the wall. `during` is the room while something was tried. */
export function videoDrawing(run: Run, now: VideoRoom, during?: VideoRoom): Drawing<Part> {
  const room = during ?? now;
  const looked = seen(run);
  const known = (part: Part) => looked.has(part) || part === touched(now, room);
  return {
    parts: partsOfRoom,
    names: partNames,
    state: (part) => state(part, room, known(part)),
    art: (part) => <Art part={part} room={room} known={known(part)} />,
    wires: <Wires room={room} />,
    lit: picture(room).screen === 'a picture',
    about: `The room. ${room.owner}’s laptop is on the lectern. The HDMI cable goes from it to the wall panel, and so does the room’s own PC. The panel sends one of them on to the projector, which lights the big screen.`,
    caption:
      during &&
      (run.began !== undefined && picture(during).screen === 'a picture'
        ? 'This is how it looked while you tried it, and the class can have it for now.'
        : 'This is how it looked while you tried it. Everything is back the way it was.'),
  };
}

/** The parts someone has looked at closely, or set themselves. The rest say so. */
function seen(run: Run): Set<Part> {
  const topics: Record<string, Part> = {
    'room.displays': 'laptop',
    'room.plug': 'cable',
    'room.panel': 'panel',
    'room.projector': 'projector',
  };
  const looked = run.log
    .flatMap((entry) => entry.shown)
    .flatMap((one) => one.observed)
    .flatMap((each: Observation) => topics[each.topic] ?? []);
  const set = run.fixes
    .flatMap((each) => each.actions)
    .flatMap((action) => (action.do === 'set' ? [action.thing.replace('room/', '') as Part] : []));
  return new Set<Part>([...looked, ...set]);
}

/** The part that's different while something is being tried. */
function touched(before: VideoRoom, during: VideoRoom): Part | undefined {
  if (before.cable.name !== during.cable.name) return 'cable';
  return before.pc.awake !== during.pc.awake ? 'panel' : undefined;
}

function state(part: Part, room: VideoRoom, known: boolean): string {
  switch (part) {
    case 'screen':
      return onScreen(room, room.owner);
    case 'pc':
      return room.pc.awake ? 'Awake' : 'Asleep';
    case 'projector':
      if (room.projector.power === 'off') return 'Its light is off';
      return known ? `On, showing ${room.projector.source}` : 'Its light is on';
    case 'cable': {
      const socket = known ? `In socket ${room.laptop.pluggedInto}` : 'Ends not looked at';
      return room.cable.name === 'spare' ? 'The spare is in' : socket;
    }
    case 'panel':
      return known ? `${room.panel.input} is lit` : 'Not looked at';
    case 'laptop':
      if (!known) return 'Not looked at';
      return screensFound(room) === 2 ? `Set to ${room.laptop.mode}` : 'Finds only its own screen';
  }
}

const wide = {
  up: 'M37 34V9H70',
  pc: 'M87 83V69H47V34H37',
  cable: 'M12 76H37V34',
  beam: 'M70 14 49 27V65H91V27Z',
};
const tall = {
  up: 'M20 19V6H70',
  pc: 'M78 94H42V19H20',
  cable: 'M20 84V19',
  beam: 'M70 14 43 27V65H97V27Z',
};

/** What joins the parts, stretched to whatever shape the room has. */
function Wires({ room }: { room: VideoRoom }) {
  const narrow = useMedia('(max-width: 699px)');
  const lines = narrow ? tall : wide;
  return (
    <svg
      className={styles.wires}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={lines.up} />
      <path d={lines.pc} />
      <path className={styles.cable} d={lines.cable} />
      {room.projector.power === 'on' && <path className={styles.beam} d={lines.beam} />}
    </svg>
  );
}

function Art({ part, room, known }: { part: Part; room: VideoRoom; known: boolean }): ReactNode {
  const { from, screen } = picture(room);
  switch (part) {
    case 'laptop':
      return (
        <svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">
          <rect x="10" y="2" width="44" height="30" rx="3" />
          <Slide x={15} y={7} />
          <path d="M3 36h58l-4 5H7z" />
        </svg>
      );
    case 'pc':
      return (
        <svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">
          <rect
            x="4"
            y="3"
            width="40"
            height="28"
            rx="2"
            className={room.pc.awake ? undefined : styles.dark}
          />
          <path d="M24 31v8M15 40h18" />
          <rect x="50" y="8" width="11" height="32" rx="2" />
        </svg>
      );
    case 'cable':
      return (
        <svg viewBox="0 0 64 30" width="64" height="30" aria-hidden="true">
          <path d="M2 15h14M48 15h14" strokeWidth="4" />
          <path d="M16 8h10v14H16zM26 10h6v10h-6zM48 8H38v14h10z" />
        </svg>
      );
    case 'panel':
      return (
        <svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">
          <rect x="4" y="2" width="56" height="40" rx="3" />
          {(['1', '2'] as const).map((input, i) => {
            const lit = known && room.panel.input === input;
            const x = 20 + i * 24;
            return (
              <g key={input}>
                <circle cx={x} cy="15" r="8" className={lit ? styles.lit : undefined} />
                <text x={x} y="19.5" className={lit ? styles.litText : undefined}>
                  {input}
                </text>
                <path d={`M${x - 7} 31h14v3l-3 3h-8l-3-3z`} />
              </g>
            );
          })}
        </svg>
      );
    case 'projector':
      return (
        <svg viewBox="0 0 64 26" width="64" height="26" aria-hidden="true">
          <rect x="4" y="3" width="56" height="18" rx="4" />
          <circle cx="32" cy="14" r="7" />
          <circle cx="52" cy="12" r="1.5" className={styles.lit} />
        </svg>
      );
    case 'screen':
      return from === 'laptop' && screen === 'a picture' ? (
        <svg viewBox="0 0 34 20" width="68" height="40" aria-hidden="true">
          <Slide x={0} y={0} />
        </svg>
      ) : null;
  }
}

/** A made-up slide: a heading, two lines and a picture. */
function Slide({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x + 1} ${y + 3}h18M${x + 1} ${y + 9}h13M${x + 1} ${y + 14}h13M${x + 21} ${y + 8}h12v9h-12z`}
    />
  );
}
