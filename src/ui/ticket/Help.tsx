import { next } from '../../engine/moves';
import { helped, isGuided } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import styles from './ticket.module.css';

const louder = ['Hint', 'A clearer hint', 'Tell me exactly'];

/** Hints, one level at a time, and “Show me” for someone who wants to be walked through the rest. */
export function Help() {
  const { ticket, run, send } = usePlaying();
  if (isGuided(run) || run.closed) return null;

  // A hint is about one move. Once that move is made, it's gone.
  const fits = run.hint?.about === JSON.stringify(next(ticket, run));
  const level = fits ? (run.hint?.level ?? 0) : 0;
  const reply = run.log.findLast((entry) => entry.reply.is === 'hinted')?.reply;
  const solo = run.round === 'solo';

  return (
    <div className={styles.help}>
      <div tabIndex={-1} data-focus="help" className={styles.message}>
        {level > 0 && reply?.is === 'hinted' && (
          <p>
            <b>Hint {level} of 3:</b> <TermText>{reply.says}</TermText>
          </p>
        )}
      </div>
      {level < 3 && (
        <button type="button" className={parts.button} onClick={() => send({ do: 'hint' }, 'help')}>
          {louder[level]}
        </button>
      )}
      <details className={styles.fold}>
        <summary>Show me the rest</summary>
        <p>
          From here on, the app points at each move and says why, as in the Guided round. You can’t
          turn it off again until the next round.
          {solo && ' It counts as done with help.'}
        </p>
        <button
          type="button"
          className={parts.button}
          onClick={() => send({ do: 'show' }, 'panel')}
        >
          Show me
        </button>
      </details>
      {solo && !helped(run) && (
        <p className={parts.quiet}>A hint makes this round count as done with help.</p>
      )}
    </div>
  );
}
