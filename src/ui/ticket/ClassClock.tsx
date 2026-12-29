import { useState } from 'react';
import { checkOf, type Entry, spent, time } from '../../engine/run';
import { took } from '../../engine/shift';
import { partOf } from '../../world/classroom';
import parts from '../parts/parts.module.css';
import { Cost } from './Cost';
import { usePlaying } from './context';
import { long } from './minutes';
import styles from './ticket.module.css';

/** How long until the class starts, and the way to get it started before the cause is found. */
export function ClassClock() {
  const { ticket, run, inShift, send, setPart } = usePlaying();
  const [open, setOpen] = useState(false);
  const { clock, caller } = ticket;
  const now = time(ticket, run);
  if (!clock || !now || run.closed) return null;
  const { left, began } = now;
  // Something that was only tried. When a fix did it, there's nothing left to carry on with.
  const early = run.log[run.began ?? -1]?.reply.is === 'shown';

  /** Tries one of the ways, on the step it belongs to, so its result shows in the usual place. */
  function go(id: string) {
    const { action } = checkOf(ticket, id);
    const step = ticket.steps.find((each) => each.checks.some((check) => check.id === id));
    if (step) send({ do: 'open', step: step.id });
    setPart(partOf(action) ?? null);
    send({ do: 'go', stage: 'check' });
    send({ do: 'act', action }, 'output');
  }

  return (
    <section className={styles.clock} aria-label="Class clock">
      <div className={styles.time}>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" />
          <path d="M10 5v5l3 2" />
        </svg>
        <p>
          <b>{words(left, began)}</b>{' '}
          {began
            ? inShift
              ? 'This clock has stopped. The shift’s hasn’t.'
              : 'The clock has stopped.'
            : inShift
              ? 'The clock moves whenever you do something, on any of your calls.'
              : 'The clock only moves when you do something.'}
        </p>
        {!began && (
          <button
            type="button"
            className={parts.button}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            Start the class another way
          </button>
        )}
      </div>
      <div role="status" className={styles.says}>
        {early && (
          <p>
            {caller.name}: “{clock.started}”
            {!run.named &&
              ' They can use that while you look for the cause. The room you see is the way you found it.'}
          </p>
        )}
        {!began && left < 0 && (
          <p>
            {caller.name}: “{clock.late}”
          </p>
        )}
      </div>
      {open && !began && (
        <div className={styles.ways}>
          <p>
            {clock.first}, and find the cause once people aren’t waiting.{' '}
            {clock.ways.length > 1
              ? 'Either of these might do it, and neither changes what you’ll find afterwards.'
              : 'This doesn’t change what you’ll find afterwards.'}
          </p>
          <div className={parts.row}>
            {clock.ways.map((id) => (
              <button key={id} type="button" className={parts.button} onClick={() => go(id)}>
                {checkOf(ticket, id).label}
                <Cost actions={[checkOf(ticket, id).action]} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** Under a result: what it took, and what's left. The clock itself may have scrolled away. */
export function Took({ entry }: { entry: Entry }) {
  const { ticket, run, inShift } = usePlaying();
  const now = time(ticket, run);
  const minutes = spent(entry);
  const at = run.log.indexOf(entry);
  if (inShift && (!ticket.clock || (now?.began && at !== run.began))) {
    const each = took(ticket, entry);
    return each > 0 && <p className={parts.quiet}>That took {long(each)}.</p>;
  }
  // Saying what a result means takes no time, so this is still true after it.
  const later = run.log.slice(at + 1).some((each) => spent(each));
  if (!ticket.clock || !now || !minutes || later) return null;
  if (now.began && at !== run.began) return null;
  const { left, began } = now;
  const ranOut = !began && left < 0 && left + minutes >= 0;
  return (
    <p className={parts.quiet}>
      That took {long(minutes)}. {words(left, began)}
      {ranOut && ` ${ticket.caller.name}: “${ticket.clock.late}”`}
    </p>
  );
}

export function words(left: number, began: boolean): string {
  if (began) {
    if (left > 0) return `The class can start, with ${long(left)} to spare.`;
    return left < 0 ? `The class can start, ${long(-left)} late.` : 'The class can start, on time.';
  }
  if (left > 0) return `Class starts in ${long(left)}.`;
  return left < 0 ? `The class should have started ${long(-left)} ago.` : 'Class starts now.';
}
