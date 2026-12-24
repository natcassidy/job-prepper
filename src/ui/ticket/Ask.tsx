import { asked } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { useProgress } from '../progress';
import { usePlaying } from './context';
import { Proved } from './Findings';
import { GuideLine } from './GuideLine';
import styles from './ticket.module.css';

const about = {
  hints:
    'Something else is wrong this time, and you decide what to check. There’s a hint on every screen if you want one.',
  solo: 'Something else is wrong this time, and there are no check buttons. You have a console on each computer, and help lists its commands. What you’d open with a mouse is listed under it.',
  room: 'Something else is wrong this time, and the checks aren’t picked out for you. Once you start checking, choose anything in the room to see what you can do with it.',
  again:
    'You’ve seen all three faults on this ticket. It could be any of them, so go by what you find.',
};

/** The first stage: what the caller says, and what they say when asked. */
export function Ask() {
  const { ticket, cause, run, send, next } = usePlaying();
  const { runs } = useProgress().saved;
  const { name, role } = ticket.caller;
  const seen = runs.some((each) => each.ticket === ticket.id && each.cause === run.cause);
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
          {seen
            ? about.again
            : run.round === 'solo' && ticket.clock
              ? about.room
              : about[run.round]}
        </p>
      )}
      <p className={styles.opening}>“{cause.says}”</p>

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
