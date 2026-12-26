import { useEffect, useId, useRef, useState } from 'react';
import { rewrite, type SavedWriteUp } from '../../progress/store';
import parts from '../parts/parts.module.css';
import { store, useProgress } from '../progress';
import { useTickets } from '../tickets';
import styles from './Notebook.module.css';

const day = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long' });

const fields = [
  { part: 'what', label: 'What was wrong' },
  { part: 'fix', label: 'What fixed it' },
  { part: 'prevent', label: 'What would stop it happening again' },
] as const;

/** The learner's own write-ups. They can be changed at any time: it's their cheat sheet. */
export function WriteUps({ writeUps }: { writeUps: SavedWriteUp[] }) {
  return writeUps.map((each) => <WriteUp key={each.at} writeUp={each} />);
}

function WriteUp({ writeUp }: { writeUp: SavedWriteUp }) {
  const ticket = useTickets().find(({ id }) => id === writeUp.ticket);
  const title = ticket?.title ?? 'A ticket that’s no longer here';
  // The run it came from ended at the same moment. Its cause tells one round from another.
  const { cause } = useProgress().saved.runs.find(({ at }) => at === writeUp.at) ?? {};
  const found = ticket?.causes.find(({ id }) => id === cause)?.label;
  const [words, setWords] = useState<Pick<SavedWriteUp, 'what' | 'fix' | 'prevent'> | null>(null);
  const card = useRef<HTMLElement>(null);
  const moved = useRef(false);
  const editing = words !== null;
  const id = useId();

  // Into the first box when it opens, and back to the button when it closes.
  useEffect(() => {
    if (moved.current) {
      card.current?.querySelector<HTMLElement>(editing ? 'textarea' : 'button')?.focus();
    }
  }, [editing]);

  function change(to: typeof words) {
    moved.current = true;
    setWords(to);
  }

  return (
    <article ref={card} className={parts.card}>
      <div className={styles.head}>
        <div>
          <h3>{found ?? title}</h3>
          <p className={parts.quiet}>
            {found && `${title}. `}
            {day.format(new Date(writeUp.at))}
          </p>
        </div>
        {!words && (
          <button
            type="button"
            className={parts.quietButton}
            onClick={() =>
              change({ what: writeUp.what, fix: writeUp.fix, prevent: writeUp.prevent })
            }
          >
            Edit
            <span className={parts.hidden}>
              {' '}
              “{found ?? title}”, {day.format(new Date(writeUp.at))}
            </span>
          </button>
        )}
      </div>
      {words ? (
        <form
          className={styles.edit}
          onSubmit={(event) => {
            event.preventDefault();
            store.update(rewrite(writeUp.at, words));
            change(null);
          }}
        >
          {fields.map(({ part, label }) => (
            <div key={part}>
              <label htmlFor={`${id}${part}`}>{label}</label>
              <textarea
                id={`${id}${part}`}
                rows={3}
                value={words[part]}
                onChange={({ target }) => setWords({ ...words, [part]: target.value })}
              />
            </div>
          ))}
          <div className={parts.row}>
            <button
              type="submit"
              className={parts.mainButton}
              disabled={fields.some(({ part }) => !words[part].trim())}
            >
              Save
            </button>
            <button type="button" className={parts.button} onClick={() => change(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <dl>
          {fields.map(({ part, label }) => (
            <div key={part}>
              <dt>{label}</dt>
              <dd>{writeUp[part]}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
