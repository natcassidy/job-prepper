import { useId, useRef } from 'react';
import { findTerms, type Term } from '../../terms';
import styles from './TermText.module.css';

/** A sentence whose technical words open a short definition. */
export function TermText({ children, not }: { children: string; not?: string }) {
  return findTerms(children, not).map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a sentence never move
      <Definition key={i} term={part.term} word={part.word} />
    ),
  );
}

function Definition({ term, word }: { term: Term; word: string }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLSpanElement>(null);

  // The browser closes a popover on Escape or a click outside. We only say where it opens.
  function place() {
    if (!button.current || !box.current) return;
    const at = button.current.getBoundingClientRect();
    const { offsetWidth: wide, offsetHeight: tall } = box.current;
    const below = at.bottom + 6 + tall < window.innerHeight;
    box.current.style.left = `${Math.max(12, Math.min(at.left, window.innerWidth - wide - 12))}px`;
    box.current.style.top = `${below ? at.bottom + 6 : Math.max(12, at.top - tall - 6)}px`;
  }

  return (
    <>
      <button ref={button} type="button" className={styles.word} popoverTarget={id}>
        {word}
      </button>
      <span ref={box} id={id} popover="auto" className={styles.box} onToggle={place}>
        <b>{term.name}</b> <span>{term.means}</span>
      </span>
    </>
  );
}
