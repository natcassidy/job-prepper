import { useEffect, useRef } from 'react';
import parts from '../parts/parts.module.css';
import { store, useProgress } from '../progress';
import styles from './ticket.module.css';

/** `/` and `?`, and the list of every shortcut. Both can be turned off, for anyone who dictates. */
export function Shortcuts(props: {
  /** What `/` goes to, in the rounds without check buttons. */
  work: 'console' | 'room' | null;
  toWork: () => void;
}) {
  const { work, toWork } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const on = useProgress().saved.settings.shortcuts !== false;
  const go = useRef(toWork);
  go.current = toWork;

  useEffect(() => {
    if (!on) return;
    const listen = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement;
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (at.closest('input:not([type="checkbox"], [type="radio"]), textarea, dialog')) return;
      // Letters pick from a menu, so only `/` goes on from there: from the computer to its console.
      if (at.closest('select') && event.key !== '/') return;
      if (event.key === '?') dialog.current?.showModal();
      else if (event.key === '/' && work) go.current();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [on, work]);

  return (
    <>
      <button
        type="button"
        className={`${parts.quietButton} ${styles.shortcuts}`}
        onClick={() => dialog.current?.showModal()}
      >
        Keyboard shortcuts
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="shortcuts">
        <h2 id="shortcuts">Keyboard shortcuts</h2>
        <dl>
          {work && <Row keys="/" does={work === 'room' ? 'Go to the room' : 'Go to the console'} />}
          <Row keys="?" does="Open this list" />
          <Row keys="← →" does="From one step to the next, once you’re on one" />
          {work === 'console' && (
            <>
              <Row keys="↑ ↓" does="In the console, earlier commands" />
              <Row keys="Tab" does="In the console, finish the word. Again for the next match" />
              <Row keys="Esc" does="In the console, clear the line, so Tab moves on" />
            </>
          )}
        </dl>
        <label className={styles.option}>
          <input
            type="checkbox"
            checked={on}
            onChange={({ target }) =>
              store.update((saved) => {
                const { shortcuts: _, ...settings } = saved.settings;
                return {
                  ...saved,
                  settings: target.checked ? settings : { ...settings, shortcuts: false },
                };
              })
            }
          />
          Use single keys as shortcuts
        </label>
        <button type="button" className={parts.button} onClick={() => dialog.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}

function Row({ keys, does }: { keys: string; does: string }) {
  return (
    <div>
      <dt>
        <kbd>{keys}</kbd>
      </dt>
      <dd>{does}</dd>
    </div>
  );
}
