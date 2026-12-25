import { useId } from 'react';
import type { WriteUp as Words } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import { Review } from './Review';
import styles from './ticket.module.css';

const fields = [
  { part: 'cause', label: 'What was wrong?' },
  { part: 'fix', label: 'What fixed it?' },
  { part: 'prevent', label: 'What would stop it happening again?' },
] as const;

/** The last stage. The learner's words first, then a model answer to hold them against. */
export function WriteUp({ onFinish }: { onFinish: () => void }) {
  const { ticket, cause, run, send } = usePlaying();
  const { writeUp, compared } = run;
  const change = (words: Partial<Words>) =>
    send({ do: 'write', writeUp: { ...writeUp, ...words } });

  return (
    <>
      <div tabIndex={-1} data-focus="panel">
        <p>
          <b>{ticket.caller.name}:</b> “{cause.thanks}”
        </p>
      </div>
      <h2 tabIndex={-1} data-focus="answer">
        {compared ? 'Compare the two' : 'Write it up'}
      </h2>
      {!compared && (
        <p className={parts.quiet}>
          A sentence in each box, for whoever sees this next. It goes in your Notebook. Once all
          three are filled, you can hold them against a good answer.
        </p>
      )}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          send({ do: 'compare' }, 'answer');
        }}
      >
        {fields.map(({ part, label }) => (
          <Field
            key={part}
            label={label}
            value={writeUp[part]}
            model={compared ? cause.writeUp[part] : undefined}
            onChange={(value) => change({ [part]: value })}
          />
        ))}
        {!compared && (
          <div>
            <button
              type="submit"
              className={parts.mainButton}
              disabled={fields.some(({ part }) => !writeUp[part].trim())}
            >
              Save and compare
            </button>
          </div>
        )}
      </form>
      {compared && (
        <>
          <fieldset className={styles.group}>
            <legend>Which of these did yours say?</legend>
            {cause.writeUp.mention.map((point, i) => (
              <label key={point} className={styles.option}>
                <input
                  type="checkbox"
                  checked={writeUp.ticked.includes(i)}
                  onChange={({ target }) =>
                    change({
                      ticked: target.checked
                        ? [...writeUp.ticked, i]
                        : writeUp.ticked.filter((each) => each !== i),
                    })
                  }
                />
                {point}
              </label>
            ))}
          </fieldset>
          <p className={parts.quiet}>
            You can still change your own words above. They’re what you’ll keep.
          </p>
          <Review />
          {run.round === 'solo' && ticket.lab && (
            <p className={parts.reading}>
              There’s an exercise to go with this ticket, on a real server. You’ll find it on Today
              once you finish.
            </p>
          )}
          <div>
            <button type="button" className={parts.mainButton} onClick={onFinish}>
              Finish
            </button>
          </div>
        </>
      )}
    </>
  );
}

function Field(props: {
  label: string;
  value: string;
  model: string | undefined;
  onChange: (value: string) => void;
}) {
  const { label, value, model, onChange } = props;
  const id = useId();
  return (
    <div className={styles.field} data-compared={model !== undefined}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} value={value} onChange={({ target }) => onChange(target.value)} />
      {model && (
        <p>
          <span className={parts.quiet}>One good answer: </span>
          {model}
        </p>
      )}
    </div>
  );
}
