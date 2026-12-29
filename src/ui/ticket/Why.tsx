import { useId, useState } from 'react';
import { forClaude } from '../../engine/claude';
import { fact } from '../../engine/learn';
import { type Entry, known, same } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import styles from './ticket.module.css';

/**
 * “Ask why” about one result: the written answer, then a way to take the question to Claude. In the
 * Guided round, what it means is right under the output already, so that isn't said again.
 */
export function Why({ entry }: { entry: Entry }) {
  const { ticket, run, next, explains } = usePlaying();
  const action = entry.shown[0]?.action;
  const check = ticket.steps
    .flatMap((step) => step.checks)
    .find((each) => same(each.action, action));
  const facts = entry.shown.flatMap((one) => one.facts).filter((id) => known(run).includes(id));

  if (next) {
    return (
      <details className={styles.fold}>
        <summary>Ask Claude about this</summary>
        <ForClaude label="Your question" />
      </details>
    );
  }
  return (
    <details className={styles.fold}>
      <summary>Ask why</summary>
      {check && (
        <p>
          <b>Why run this?</b> <TermText>{check.why}</TermText>
        </p>
      )}
      {(explains ? [] : facts).map((id) => (
        <p key={id}>
          <b>{facts.length > 1 ? `${fact(ticket, id).note}.` : 'What does it mean?'}</b>{' '}
          <TermText>{fact(ticket, id).means}</TermText>
        </p>
      ))}
      <ForClaude label="Still wondering? Ask Claude" />
    </details>
  );
}

/** Copies the ticket so far as text. The app never talks to Claude itself. */
export function ForClaude({ label }: { label: string }) {
  const { ticket, run } = usePlaying();
  const id = useId();
  const [question, setQuestion] = useState('');
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const text = forClaude(ticket, run, question);

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        rows={2}
        value={question}
        onChange={({ target }) => {
          setQuestion(target.value);
          setCopied(null);
        }}
      />
      <div>
        <button
          type="button"
          className={parts.button}
          onClick={() =>
            Promise.resolve()
              .then(() => navigator.clipboard.writeText(text))
              .then(
                () => setCopied('yes'),
                () => setCopied('no'),
              )
          }
        >
          Copy for Claude
        </button>
      </div>
      <p className={parts.quiet} role="status">
        {copied === 'yes' && 'Copied. Paste it into Claude.'}
        {copied === 'no' && 'This browser won’t copy for you. Select the text below instead.'}
        {!copied &&
          'Copies your question with what you’ve heard, noted and seen so far. Nothing leaves this page until you paste it.'}
      </p>
      {copied === 'no' && (
        <textarea
          rows={8}
          readOnly
          value={text}
          aria-label="Text for Claude"
          onFocus={({ target }) => target.select()}
        />
      )}
    </div>
  );
}
