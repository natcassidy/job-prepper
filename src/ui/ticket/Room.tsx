import type { ReactNode } from 'react';
import type { VideoRoom } from '../../engine/contract';
import { controlsNow, type Part, partName } from '../../world/classroom';
import parts from '../parts/parts.module.css';
import { Cost } from './Cost';
import { usePlaying } from './context';
import styles from './Room.module.css';
import { partsOf, stepWith } from './roomSteps';
import { soundDrawing } from './soundDrawing';
import shared from './ticket.module.css';
import { videoDrawing } from './videoDrawing';

/** One half of the classroom, as a drawing made of buttons. */
export interface Drawing<P extends Part = Part> {
  parts: readonly P[];
  names: Record<P, string>;
  state: (part: P) => string; // what's known about it, in words
  art: (part: P) => ReactNode;
  wires: ReactNode; // what joins them
  lit?: boolean; // there's a picture on the big screen
  about: string; // the drawing in words, for someone who can't see it
  caption: string | undefined;
}

/**
 * The classroom. Every part is a real button on top of the drawing, with its name and what's known
 * about it, so nothing depends on seeing the picture. `during` is the room while something was
 * being tried.
 */
export function Room({ during, still }: { during?: VideoRoom | undefined; still?: boolean }) {
  const { run } = usePlaying();
  const { room, sound } = run.world;
  if (sound) return <Scene kind="sound" drawing={soundDrawing(run, sound)} still={still} />;
  if (room) return <Scene kind="video" drawing={videoDrawing(run, room, during)} still={still} />;
  return null;
}

function Scene<P extends Part>(props: {
  kind: string;
  drawing: Drawing<P>;
  still?: boolean | undefined;
}) {
  const { kind, drawing, still } = props;
  const { ticket, run, send, typing, part: chosen, setPart } = usePlaying();
  const { parts: all, names, state, art, wires, lit, about, caption } = drawing;
  const isOn = (part: Part) =>
    typing ? part === chosen : !still && partsOf(ticket, run.step).includes(part);

  return (
    <figure className={styles.room} data-kind={kind} data-picture={lit}>
      <div className={styles.scene}>
        {wires}
        {all.map((part) => {
          const inside = (
            <>
              {art(part)}
              <span className={styles.name}>{names[part]}</span>
              <span className={styles.state}>{state(part)}</span>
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
          {about} {all.map((part) => `${names[part]}: ${state(part)}.`).join(' ')}
        </span>
        {caption}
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
  if (!part) return null;
  const held = run.log.at(-1)?.reply.is === 'held';

  return (
    <section aria-labelledby="controls" className={shared.group}>
      <h3 id="controls" tabIndex={-1} data-focus="console">
        {partName(run.world, part)}
      </h3>
      {kinds.map(({ kind, legend }) => {
        const mine = controlsNow(run.world).filter((each) => each.part === part);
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
            {run.began === undefined &&
              ' If the class can’t wait, use “Start the class another way”.'}
          </>
        )}
      </p>
    </section>
  );
}
