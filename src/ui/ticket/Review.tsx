import { fact } from '../../engine/learn';
import { type Line, review } from '../../engine/review';
import { helped, type Time } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import { long, short } from './minutes';
import styles from './ticket.module.css';

/** The end of a run: what the learner did, what decided it, and where it went the long way round. */
export function Review() {
  const { ticket, run, inShift } = usePlaying();
  const { lines, checks, enough, wrong, time } = review(ticket, run);
  const guided = run.round === 'guided';
  // The Guided round chose the moves, so only what decided it is worth looking back at.
  const shown = guided ? lines.filter((line) => line.decided) : lines;

  return (
    <section aria-labelledby="review" className={styles.review}>
      <h2 id="review">{guided ? 'What decided it' : 'Looking back'}</h2>
      {run.round === 'solo' && (
        <p>
          <b>{helped(run) ? 'Done with help.' : 'Done alone.'}</b>
          {wrong > 0 &&
            ` You named ${wrong === 1 ? 'one wrong cause' : `${wrong} wrong causes`} on the way${wrong > 1 ? ', so it comes back sooner' : ''}.`}
        </p>
      )}
      {!guided && (
        <p>
          {checks > enough
            ? `You ran ${checks} checks before you named the cause. The shortest way takes ${enough === 1 ? 'one' : enough}.`
            : `You ran ${checks} ${checks === 1 ? 'check' : 'checks'} before you named the cause, and that was enough.`}{' '}
          What decided it is marked.
        </p>
      )}
      {time && (
        <p>
          {ending(time)}
          {inShift &&
            !!run.elsewhere &&
            ` ${sentence(long(run.elsewhere))} of it went on your other calls.`}
        </p>
      )}
      <ol>
        {shown.map((line) => (
          <Moment key={line.entry} line={line} />
        ))}
      </ol>
    </section>
  );
}

const sentence = (text: string) => `${text[0]?.toUpperCase()}${text.slice(1)}`;

function ending({ left, began }: Time): string {
  if (!began) return '';
  if (left < 0)
    return `The class started ${long(-left)} late. The times show where the minutes went.`;
  const spare = left > 0 ? `, with ${long(left)} to spare` : ' on time';
  return `The class could start${spare}. The times show what each thing took.`;
}

function Moment({ line }: { line: Line }) {
  const { ticket } = usePlaying();
  return (
    <li data-decided={line.decided} data-aside={!!line.aside}>
      <p>
        {line.did}
        {!!line.minutes && <span className={styles.took}> {short(line.minutes)}</span>}
        {line.decided && <b> This decided it.</b>}
      </p>
      {line.command && <code>{line.command}</code>}
      {line.learned.map((id) => {
        const { note, means } = fact(ticket, id);
        return (
          <p key={id} className={parts.quiet}>
            {note}. <TermText>{means}</TermText>
          </p>
        );
      })}
      {line.aside && <p className={parts.quiet}>{line.aside}</p>}
    </li>
  );
}
