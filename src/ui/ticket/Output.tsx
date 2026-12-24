import { Fragment, useLayoutEffect, useRef } from 'react';
import type { Show, World } from '../../engine/contract';
import type { Shown } from '../../engine/run';
import styles from './Output.module.css';

/** What one action showed: a console, a browser or a document, with the parts that matter marked. */
export function Output({ shown, world, marks }: { shown: Shown; world: World; marks: string[] }) {
  const { action, show, note } = shown;
  const machine = action.do === 'run' ? world.machines?.[action.on]?.label : undefined;
  return (
    <>
      {show.as === 'terminal' && action.do === 'run' && (
        <Terminal machine={machine ?? ''} command={action.command} text={show.text} marks={marks} />
      )}
      {show.as === 'browser' && <Browser show={show} marks={marks} />}
      {show.as === 'document' && <Document show={show} marks={marks} />}
      {note && <p className={styles.note}>{note}</p>}
    </>
  );
}

function Terminal(props: { machine: string; command: string; text: string; marks: string[] }) {
  const { machine, command, text, marks } = props;
  const box = useRef<HTMLPreElement>(null);

  // The part that matters has to be in view, even when the console is narrower than its output.
  // biome-ignore lint/correctness/useExhaustiveDependencies: new output, new place to scroll to
  useLayoutEffect(() => {
    const out = box.current;
    const hit = [...(out?.querySelectorAll('mark') ?? [])].at(-1);
    if (!out || !hit) return;
    const end = hit.offsetLeft + hit.offsetWidth + 14;
    out.scrollLeft = Math.min(Math.max(0, end - out.clientWidth), Math.max(0, hit.offsetLeft - 14));
  }, [text]);

  return (
    <div className={styles.console}>
      <p>{machine}</p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls sideways, so it has to take focus */}
      <pre ref={box} tabIndex={0}>
        <span className={styles.typed}>PS&gt; {command}</span>
        {'\n'}
        <Marked text={text.replace(/\s+$/, '')} marks={marks} />
      </pre>
    </div>
  );
}

function Browser({ show, marks }: { show: Extract<Show, { as: 'browser' }>; marks: string[] }) {
  return (
    <div className={styles.browser}>
      <p className={styles.address}>{show.address}</p>
      <div className={styles.sheet}>
        <p className={styles.title}>{show.title}</p>
        {show.lines.map((line) => (
          <p key={line}>
            <Marked text={line} marks={marks} />
          </p>
        ))}
        {show.code && (
          <p className={styles.code}>
            <Marked text={show.code} marks={marks} />
          </p>
        )}
      </div>
    </div>
  );
}

function Document({ show, marks }: { show: Extract<Show, { as: 'document' }>; marks: string[] }) {
  return (
    <div className={styles.document}>
      <p className={styles.title}>{show.title}</p>
      <dl>
        {show.rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <Marked text={value} marks={marks} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Marks the last place each part appears: answers come after the settings that led to them. */
function Marked({ text, marks }: { text: string; marks: string[] }) {
  const spots = marks
    .map((mark) => ({ from: text.lastIndexOf(mark), length: mark.length }))
    .filter(({ from }) => from >= 0)
    .sort((a, b) => a.from - b.from)
    .filter(
      (spot, i, all) => i === 0 || spot.from >= (all[i - 1]?.from ?? 0) + (all[i - 1]?.length ?? 0),
    );
  let end = 0;
  return (
    <>
      {spots.map(({ from, length }) => {
        const before = text.slice(end, from);
        end = from + length;
        return (
          <Fragment key={from}>
            {before}
            <mark>{text.slice(from, end)}</mark>
          </Fragment>
        );
      })}
      {text.slice(end)}
    </>
  );
}
