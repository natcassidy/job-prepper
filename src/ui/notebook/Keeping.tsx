import { type ReactNode, useEffect, useRef, useState } from 'react';
import { read, type Saved } from '../../progress/store';
import { download } from '../parts/download';
import parts from '../parts/parts.module.css';
import { store, useProgress } from '../progress';
import styles from './Notebook.module.css';

const day = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long' });

/** The learner's record: a copy to keep, a copy to load, and a way to forget it all. */
export function Keeping() {
  const { saved } = useProgress();
  const [loaded, setLoaded] = useState<Saved | null>(null);
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const damaged = store.damaged();
  const nothing = saved.runs.length === 0 && Object.keys(saved.current).length === 0;

  function saveCopy() {
    const date = new Intl.DateTimeFormat('en-CA').format(new Date());
    download(`job-prepper-${date}.json`, store.copy());
    setSaid('Saved a copy. Look for it where your browser keeps downloads.');
  }

  /** The button that asked may be switched off by now, so focus goes to what happened. */
  function report(what: string) {
    setSaid(what);
    setTimeout(() => status.current?.focus());
  }

  async function open(chosen: File | undefined) {
    if (!chosen) return;
    setSaid('');
    try {
      setLoaded(read(await chosen.text()));
    } catch {
      setSaid(
        `“${chosen.name}” isn’t a copy this app can read, so nothing has changed. Look for one that starts with job-prepper.`,
      );
    }
  }

  return (
    <>
      <p className={parts.reading}>
        Your progress is kept in this browser and nowhere else, so clearing your browsing data
        deletes it. Save a copy now and then, or to carry on with another computer.
      </p>
      <p className={parts.reading}>
        {nothing ? 'There’s nothing to save yet.' : `${holds(saved)}.`}
      </p>
      <div className={parts.row}>
        <button
          type="button"
          className={nothing ? parts.button : parts.mainButton}
          disabled={nothing}
          onClick={saveCopy}
        >
          Save a copy
        </button>
        <button type="button" className={parts.button} onClick={() => file.current?.click()}>
          Load a copy
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="A copy to load"
          onChange={({ target }) => {
            open(target.files?.[0]);
            target.value = ''; // so the same file can be chosen again
          }}
        />
      </div>
      <p ref={status} role="status" tabIndex={-1} className={styles.said}>
        {said}
      </p>

      {damaged.length > 0 && (
        <div className={parts.trouble}>
          <p>
            <b>
              {damaged.length === 1
                ? 'There’s an older record here that couldn’t be read.'
                : `There are ${damaged.length} older records here that couldn’t be read.`}
            </b>{' '}
            It’s kept exactly as it was. It may be possible to repair it, so save a copy before you
            clear anything.
          </p>
          {damaged.map((text, i) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: they're kept in order
              key={i}
              type="button"
              className={parts.button}
              onClick={() => download(`job-prepper-unreadable-${i + 1}.json`, text)}
            >
              Save the {damaged.length === 1 ? 'unreadable record' : `unreadable record ${i + 1}`}
            </button>
          ))}
        </div>
      )}

      <h3>Start over</h3>
      <p className={parts.reading}>
        This deletes everything the app has kept in this browser. It asks first.
      </p>
      <div>
        <button
          type="button"
          className={parts.button}
          disabled={nothing && damaged.length === 0}
          onClick={() => setAsking(true)}
        >
          Clear everything
        </button>
      </div>

      {loaded && (
        <Ask
          title="Replace your progress with this copy?"
          yes="Replace it"
          onYes={() => {
            store.update(() => loaded);
            report('Loaded. Everything here now comes from that copy.');
          }}
          onClose={() => setLoaded(null)}
          keep={nothing ? null : saveCopy}
        >
          <p>
            <b>The copy has</b> {lower(holds(loaded))}.
          </p>
          <p>
            <b>This browser has</b> {nothing ? 'nothing yet' : lower(holds(saved))}.
            {!nothing && ' Loading the copy replaces all of it. The two aren’t added together.'}
          </p>
        </Ask>
      )}
      {asking && (
        <Ask
          title="Delete everything?"
          yes="Delete everything"
          onYes={() => {
            store.clear();
            report('Everything has been deleted from this browser.');
          }}
          onClose={() => setAsking(false)}
          keep={nothing ? null : saveCopy}
        >
          <p>
            {nothing ? '' : `${holds(saved)}. `}
            {damaged.length > 0 && 'That includes what couldn’t be read. '}
            There’s no way to get it back, unless you’ve saved a copy.
          </p>
        </Ask>
      )}
    </>
  );
}

/** A question before something that can't be undone. */
function Ask(props: {
  title: string;
  yes: string;
  onYes: () => void;
  onClose: () => void;
  keep: (() => void) | null;
  children: ReactNode;
}) {
  const { title, yes, onYes, onClose, keep, children } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [kept, setKept] = useState(false);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className={styles.ask} aria-labelledby="asking" onClose={onClose}>
      <h2 id="asking">{title}</h2>
      {children}
      <div className={parts.row}>
        {keep && (
          <button
            type="button"
            className={parts.button}
            onClick={() => {
              keep();
              setKept(true);
            }}
          >
            {kept ? 'Saved. Save another copy' : 'Save a copy of what’s here first'}
          </button>
        )}
        <button
          type="button"
          className={parts.button}
          onClick={() => {
            onYes();
            dialog.current?.close();
          }}
        >
          {yes}
        </button>
        <button type="button" className={parts.button} onClick={() => dialog.current?.close()}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}

/** 'Nine finished runs and one unfinished, the last from January 14, 2027'. */
function holds({ runs, current }: Saved): string {
  const open = Object.keys(current).length;
  const last = runs.at(-1);
  return [
    `${runs.length} finished ${runs.length === 1 ? 'run' : 'runs'}`,
    open > 0 && ` and ${open} unfinished`,
    last && `, the last from ${day.format(new Date(last.at))}`,
  ]
    .filter(Boolean)
    .join('');
}

function lower(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
