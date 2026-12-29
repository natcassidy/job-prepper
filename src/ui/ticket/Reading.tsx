import { useEffect, useMemo, useRef, useState } from 'react';
import { fact } from '../../engine/learn';
import { readings } from '../../engine/read';
import type { Entry } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import { highlights } from './Findings';
import styles from './ticket.module.css';
import { Why } from './Why';

/**
 * What the last result means, asked of the learner. A right answer goes in their notes, and only
 * then does the app say anything about it.
 */
export function Reading() {
  const { ticket, run, send, reading, movedOn } = usePlaying();
  const [picks, setPicks] = useState<{ at: number; ids: string[] }>({ at: -1, ids: [] });
  const options = useMemo(() => readings(ticket, run, reading), [ticket, run, reading]);
  const box = useRef<HTMLElement>(null);
  const entry = run.log[reading];
  const last = run.log.at(-1);
  const answered =
    !movedOn &&
    (last?.event.do === 'read' || last?.event.do === 'point') &&
    last.event.entry === reading
      ? last.reply
      : undefined;
  // A new question comes into view, however long the result above it is.
  const asks = options.length > 0 ? reading : -1;
  useEffect(() => {
    if (asks >= 0) box.current?.scrollIntoView({ block: 'nearest' });
  }, [asks]);

  if (!entry || (options.length === 0 && answered?.is !== 'read')) return null;
  const picked = picks.at === reading ? picks.ids : [];
  const pointed = isPointed(run.log, reading);
  const canPoint = entry.shown.some((shown) => highlights(ticket, shown).length > 0);

  return (
    <section ref={box} aria-labelledby="reading" className={styles.reading}>
      <h3 id="reading" tabIndex={-1} data-focus="reading">
        What does that tell you?
      </h3>
      <div role="status" className={styles.says}>
        {answered?.is === 'read' && <Right entry={entry} fresh={answered.fresh} />}
        {answered?.is === 'misread' && (
          <p>
            <b>Not quite.</b> “{answered.says[0]}” isn’t what it shows, so nothing went in your
            notes. Read it again.
          </p>
        )}
        {answered?.is === 'pointed' && <p>It’s marked in the result now. What does it say?</p>}
        {answered?.is === 'read' && answered.more && <p>There’s something else in it as well.</p>}
      </div>
      {options.length > 0 && (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            send({ do: 'read', entry: reading, picked }, 'reading');
            setPicks({ at: -1, ids: [] });
          }}
        >
          <fieldset className={styles.options}>
            <legend>Pick everything it shows</legend>
            {options.map(({ id, says }) => (
              <label key={id} className={styles.option}>
                <input
                  type="checkbox"
                  checked={picked.includes(id)}
                  onChange={({ target }) =>
                    setPicks({
                      at: reading,
                      ids: target.checked ? [...picked, id] : picked.filter((each) => each !== id),
                    })
                  }
                />
                {says}
              </label>
            ))}
          </fieldset>
          <div className={parts.row}>
            <button type="submit" className={parts.mainButton} disabled={picked.length === 0}>
              Add to my notes
            </button>
            {answered?.is === 'misread' && canPoint && !pointed && (
              <button
                type="button"
                className={parts.button}
                onClick={() => send({ do: 'point', entry: reading }, 'reading')}
              >
                Show me where to look
              </button>
            )}
          </div>
          {answered?.is === 'misread' && canPoint && !pointed && run.round === 'solo' && (
            <p className={parts.quiet}>Being shown counts as help.</p>
          )}
        </form>
      )}
      {answered?.is === 'read' && run.round !== 'solo' && <Why entry={entry} />}
    </section>
  );
}

/** What went in the notes. In the Guided round, with what it means. */
function Right({ entry, fresh }: { entry: Entry; fresh: string[] }) {
  const { ticket, explains } = usePlaying();
  const seen = entry.shown.flatMap(({ facts }) => facts);
  const direct = fresh.filter((id) => fact(ticket, id).when && seen.includes(id));
  const follows = fresh.filter((id) => !direct.includes(id));
  return (
    <>
      <p>
        <b>Right.</b> It’s in your notes now.
      </p>
      {explains &&
        direct.map((id) => (
          <p key={id}>
            {direct.length > 1 && <b>{fact(ticket, id).note}. </b>}
            <TermText>{fact(ticket, id).means}</TermText>
          </p>
        ))}
      {follows.map((id) => (
        <p key={id}>
          <b>With what you knew already: {lower(fact(ticket, id).note)}.</b>{' '}
          {explains && <TermText>{fact(ticket, id).means}</TermText>}
        </p>
      ))}
    </>
  );
}

const lower = (note: string) =>
  note.replace(/^(The|This|It|Both|Only|A|An)\b/, (a) => a.toLowerCase());

/** True once the learner has asked where in this result the answer is, until they've read it. */
export function isPointed(log: Entry[], at: number): boolean {
  const about = log.filter(
    ({ event }) => (event.do === 'point' || event.do === 'read') && event.entry === at,
  );
  const asked = about.findLastIndex(({ reply }) => reply.is === 'pointed');
  return asked >= 0 && !about.slice(asked).some(({ reply }) => reply.is === 'read');
}
