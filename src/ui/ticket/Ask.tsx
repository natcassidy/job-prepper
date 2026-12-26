import { asked, opening } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import { Proved } from './Findings';
import { GuideLine } from './GuideLine';
import styles from './ticket.module.css';

const about = {
  hints:
    'Something else is wrong this time, and you decide what to check. Open any of the steps above, in any order. There’s a hint on every screen if you want one.',
  solo: 'Something else is wrong this time, and nobody picks the checks for you. Once you start checking, you can type commands on any of the computers, starting with help. The buttons under the console open everything else.',
  room: 'Something else is wrong this time, and the checks aren’t picked out for you. Once you start checking, choose anything in the room to see what you can do with it.',
  shift:
    'You have three calls. One question often tells you who can’t work, and how soon that matters. Asking takes no time.',
  again:
    'You’ve seen all three faults on this ticket. It could be any of them, so go by what you find.',
};

/** The first stage: what the caller says, and what they say when asked. */
export function Ask() {
  const { ticket, run, inShift, send, next } = usePlaying();
  const { name, role } = ticket.caller;
  const done = asked(run);
  const left = ticket.questions.filter(({ id }) => !done.includes(id));
  const answers = run.log.filter(({ reply }) => reply.is === 'answered');

  return (
    <>
      <h2 tabIndex={-1} data-focus="panel">
        {name}, {role.toLowerCase()}
      </h2>
      {run.log.length === 0 && run.round !== 'guided' && (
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

      {answers.length > 0 && (
        <div className={styles.talk}>
          {answers.map(({ event, reply }, i) => {
            if (event.do !== 'ask' || reply.is !== 'answered') return null;
            const last = i === answers.length - 1;
            return (
              <div key={event.question} tabIndex={-1} data-focus={last ? 'answer' : undefined}>
                <p className={parts.quiet}>
                  {ticket.questions.find(({ id }) => id === event.question)?.text}
                </p>
                <p>{reply.says.startsWith('“') ? reply.says : `“${reply.says}”`}</p>
                {last && <Proved ids={reply.fresh} />}
              </div>
            );
          })}
        </div>
      )}

      <GuideLine />
      {left.length > 0 && (
        <fieldset className={styles.group}>
          <legend>Ask {name}</legend>
          <div className={parts.row}>
            {left.map(({ id, text }) => {
              const isNext = next?.move === 'ask' && next.question === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={isNext ? parts.mainButton : parts.button}
                  onClick={() => send({ do: 'ask', question: id }, 'answer')}
                >
                  {text}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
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
