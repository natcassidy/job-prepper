import type { ReactNode } from 'react';
import type { Observation, VideoRoom } from '../../engine/contract';
import type { Run } from '../../engine/run';
import {
  controlsNow,
  onScreen,
  type Part,
  partNames,
  parts as partsOfRoom,
  picture,
  screensFound,
} from '../../world/room';
import parts from '../parts/parts.module.css';
import { useMedia } from '../parts/useMedia';
import { Cost } from './Cost';
import { usePlaying } from './context';
import styles from './Room.module.css';
import { stepWith } from './roomSteps';
import shared from './ticket.module.css';

/**
 * The classroom. Every part is a real button on top of the drawing, with its name and what's known
 * about it, so nothing depends on seeing the picture. `during` is the room while something was
 * being tried.
 */
export function Room({ during, still }: { during?: VideoRoom | undefined; still?: boolean }) {
  const { ticket, run, send, typing, part: chosen, setPart } = usePlaying();
  const { room: now } = run.world;
  if (!now) return null;
  const room = during ?? now;
  const looked = seen(run);
  const known = (part: Part) => looked.has(part) || part === touched(now, room);
  const describe = (part: Part) => state(part, room, known(part));
  const isOn = (part: Part) =>
    typing ? part === chosen : stepWith(ticket, part)?.id === run.step && !still;

  return (
    <figure className={styles.room} data-picture={picture(room).screen === 'a picture'}>
      <div className={styles.scene}>
        <Wires room={room} />
        {partsOfRoom.map((part) => {
          const inside = (
            <>
              <Art part={part} room={room} known={known(part)} />
              <span className={styles.name}>{partNames[part]}</span>
              <span className={styles.state}>{describe(part)}</span>
            </>
          );
          const common = { className: styles.part, 'data-part': part, 'data-on': isOn(part) };
          return still ? (
            <div key={part} {...common}>
              {inside}
            </div>
          ) : (
            <button
              key={part}
              type="button"
              {...common}
              aria-pressed={isOn(part)}
              onClick={() => {
                setPart(part);
                const step = stepWith(ticket, part);
                if (step) send({ do: 'open', step: step.id }, typing ? 'console' : 'panel');
              }}
            >
              {inside}
            </button>
          );
        })}
      </div>
      <figcaption>
        <span className={parts.hidden}>
          The room. {room.owner}’s laptop is on the lectern. The HDMI cable goes from it to the wall
          panel, and so does the room’s own PC. The panel sends one of them on to the projector,
          which lights the big screen.{' '}
          {partsOfRoom.map((part) => `${partNames[part]}: ${describe(part)}.`).join(' ')}
        </span>
        {during &&
          (run.began !== undefined && picture(during).screen === 'a picture'
            ? 'This is how it looked while you tried it, and what the class has now.'
            : 'This is how it looked while you tried it. Everything is back the way it was.')}
      </figcaption>
    </figure>
  );
}

/** Looking leaves the room as it was. Changing something doesn't, so the two are kept apart. */
const kinds = [
  { kind: 'look', legend: 'Check it' },
  { kind: 'set', legend: 'Change it' },
] as const;

/** On your own: everything that can be done with the chosen part of the room. */
export function Controls() {
  const { run, send, part } = usePlaying();
  const { room } = run.world;
  if (!room || !part) return null;
  const held = run.log.at(-1)?.reply.is === 'held';

  return (
    <section aria-labelledby="controls" className={shared.group}>
      <h3 id="controls" tabIndex={-1} data-focus="console">
        {partNames[part]}
      </h3>
      {kinds.map(({ kind, legend }) => {
        const mine = controlsNow(room).filter((each) => each.part === part);
        const offered = mine.filter(({ action }) => action.do === kind);
        if (offered.length === 0) return null;
        return (
          <fieldset key={kind} className={shared.group}>
            <legend>{legend}</legend>
            <div className={parts.row}>
              {offered.map(({ label, action }) => (
                <button
                  key={label}
                  type="button"
                  className={parts.button}
                  onClick={() => {
                    const focus = action.do === 'set' && !run.named ? undefined : 'output';
                    send({ do: 'act', action }, focus);
                  }}
                >
                  {label}
                  <Cost actions={[action]} />
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
      <p role="status" className={shared.message}>
        {held && (
          <>
            <b>That would change the room, so you haven’t done it yet.</b> What do you think is
            wrong first? Name the cause, and you can do it from Fix.
            {run.began === undefined && ' If the class can’t wait, use “Get the class going”.'}
          </>
        )}
      </p>
    </section>
  );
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
      const socket = known ? `In socket ${room.laptop.pluggedInto}` : 'Not looked at';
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
