import { fact } from '../../engine/learn';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import styles from './ticket.module.css';

/** Beside the work: who called, and everything found out so far. */
export function Aside() {
  const { ticket, cause, run, look } = usePlaying();
  const { name, role } = ticket.caller;
  const newest = run.log.length - 1;

  return (
    <>
      {run.stage !== 'ask' && (
        <div>
          <h2 className={styles.small}>
            {name}, {role.toLowerCase()}
          </h2>
          <p>“{cause.says}”</p>
        </div>
      )}
      <div>
        <h2 className={styles.small}>Notes</h2>
        {run.notes.length === 0 ? (
          <p className={parts.quiet}>What you find out goes here.</p>
        ) : (
          <ul className={styles.notes}>
            {run.notes.map(({ fact: id, entry }) => (
              <li key={id}>
                <button
                  type="button"
                  className={`${parts.quietButton} ${styles.note}`}
                  data-new={entry === newest}
                  title="See where this came from"
                  onClick={() => look(entry)}
                >
                  {fact(ticket, id).note}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
