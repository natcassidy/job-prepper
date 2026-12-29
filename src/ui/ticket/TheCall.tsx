import { heard, opening } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import { GuideLine } from './GuideLine';
import styles from './ticket.module.css';

const about = {
  guided:
    'One of the steps above isn’t working. You decide which to check, in any order, and what you find is explained as you go. There’s a hint on every screen if you want one.',
  hints:
    'Something else is wrong this time, and nothing is explained unless you ask. Open any of the steps above, in any order. There’s still a hint on every screen.',
  solo: 'Something else is wrong this time, and nobody picks the checks for you. Type commands on any of the computers, starting with help. The buttons under the console open everything else.',
  room: 'Something else is wrong this time, and the checks aren’t picked out for you. Choose anything in the room to see what you can do with it.',
  shift:
    'You have three calls. What each caller says tells you who can’t work, and how soon it matters.',
  again:
    'You’ve seen all three faults on this ticket. It could be any of them, so go by what you find.',
};

/** The first stage: everything the caller knows. There's nothing to do here but read it. */
export function TheCall() {
  const { ticket, run, inShift, send, next } = usePlaying();
  const { name, role } = ticket.caller;

  return (
    <>
      <h2 tabIndex={-1} data-focus="panel">
        {name}, {role.toLowerCase()}
      </h2>
      {run.log.length === 0 && (
        <p className={parts.quiet}>
          {inShift
            ? about.shift
            : run.again
              ? about.again
              : run.round === 'solo' && ticket.clock
                ? about.room
                : about[run.round]}
        </p>
      )}
      <p className={styles.opening}>“{opening(ticket, run)}”</p>
      <dl className={styles.talk}>
        {heard(ticket, run.cause).map(({ id, text, says }) => (
          <div key={id}>
            <dt className={parts.quiet}>{text}</dt>
            <dd>{says.startsWith('“') ? says : `“${says}”`}</dd>
          </div>
        ))}
      </dl>
      <GuideLine />
      {!next && (
        <div>
          <button
            type="button"
            className={parts.mainButton}
            onClick={() => send({ do: 'go', stage: 'check' }, 'panel')}
          >
            Start checking
          </button>
        </div>
      )}
    </>
  );
}
