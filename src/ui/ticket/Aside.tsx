import { fact } from '../../engine/learn';
import { fromCaller, opening, stepOf } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { Hand, Verdict } from './Check';
import { usePlaying } from './context';
import { Changes } from './Fix';
import { Reading } from './Reading';
import styles from './ticket.module.css';
import { Ways } from './Ways';

/** Beside the work: what goes with it, everything found out so far, and who called. */
export function Aside() {
  const { ticket, run, look, wide, typing } = usePlaying();
  const { name, role } = ticket.caller;
  const step = stepOf(ticket, run.step);
  const newest = run.log.length - 1;
  // What's found after a change can say the opposite of what was found before it.
  const before = run.notes.filter(({ entry }) => run.changedAt === 0 || entry < run.changedAt);
  const since = run.notes.filter((each) => !before.includes(each));
  const list = (notes: typeof run.notes) => (
    <ul className={styles.notes}>
      {notes.map(({ fact: id, entry }) => (
        <li key={id}>
          {run.stage === 'ask' && entry === fromCaller ? (
            fact(ticket, id).note // It came from the words beside it.
          ) : (
            <button
              type="button"
              className={`${parts.quietButton} ${styles.note}`}
              data-new={entry === newest && entry !== fromCaller}
              title="See where this came from"
              onClick={() => look(entry)}
            >
              {fact(ticket, id).note}
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {wide && run.stage === 'check' && typing && (ticket.clock ? <Hand /> : <Reading />)}
      {wide && run.stage === 'check' && typing && step && <Verdict step={step} />}
      {wide && run.stage === 'check' && <Ways />}
      {wide && run.stage === 'fix' && <Changes />}
      <div>
        <h2 className={styles.small}>Notes</h2>
        {run.notes.length === 0 ? (
          <p className={parts.quiet}>What you find out goes here.</p>
        ) : (
          list(before)
        )}
      </div>
      {since.length > 0 && (
        <div>
          <h2 className={styles.small}>Since your last change</h2>
          {list(since)}
        </div>
      )}
      {run.stage !== 'ask' && (
        <div>
          <h2 className={styles.small}>
            {name}, {role.toLowerCase()}
          </h2>
          <p>“{opening(ticket, run)}”</p>
        </div>
      )}
    </>
  );
}
