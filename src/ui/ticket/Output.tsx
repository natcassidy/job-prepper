import { useLayoutEffect, useRef } from 'react';
import type { CertificateView, LoggedEvent, Show, World } from '../../engine/contract';
import type { Shown } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { Command } from './Command';
import styles from './Output.module.css';
import { Marked, Printed } from './Printed';

/** What one action showed: a console, a browser or a document, with the parts that matter marked. */
export function Output({ shown, world, marks }: { shown: Shown; world: World; marks: string[] }) {
  const { action, show, note } = shown;
  const on = action.do === 'run' ? action.on : action.do === 'look' ? action.at.split('/')[0] : '';
  const machine = world.machines?.[on ?? '']?.label;
  return (
    <>
      {show.as === 'terminal' && action.do === 'run' && (
        <Terminal machine={machine ?? ''} command={action.command} text={show.text} marks={marks} />
      )}
      {show.as === 'browser' && <Browser machine={machine ?? ''} show={show} marks={marks} />}
      {show.as === 'document' && <Document show={show} marks={marks} />}
      {show.as === 'log' && <Log show={show} marks={marks} />}
      {show.as === 'amounts' && <Amounts show={show} marks={marks} />}
      {show.as === 'certificate' && (
        <Certificate machine={machine ?? ''} show={show} marks={marks} />
      )}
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
    const reveal = () => {
      const out = box.current;
      const hit = [...(out?.querySelectorAll('mark') ?? [])].at(-1);
      if (!out || !hit) return;
      const end = hit.offsetLeft + hit.offsetWidth + 14;
      const start = hit.offsetLeft - 14;
      out.scrollLeft = Math.max(0, Math.min(end - out.clientWidth, start));
    };
    reveal();
    // The first console on a page can be drawn before its typeface has arrived.
    if (document.fonts.status === 'loading') document.fonts.ready.then(reveal);
  }, [text]);

  return (
    <div className={styles.console}>
      <p>{machine}</p>
      {/* Outside the part that scrolls, so it stays in view. */}
      <code className={styles.typed}>
        PS&gt; <Command>{command}</Command>
      </code>
      {text.trim() && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls sideways, so it has to take focus
        <pre ref={box} tabIndex={0}>
          <span className={styles.out}>
            <Printed text={text.replace(/\s+$/, '')} marks={marks} />
          </span>
        </pre>
      )}
    </div>
  );
}

function Browser(props: {
  machine: string;
  show: Extract<Show, { as: 'browser' }>;
  marks: string[];
}) {
  const { machine, show, marks } = props;
  return (
    <div className={styles.browser}>
      <p className={styles.where}>{machine}</p>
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

/** A few lines of an event log. Finding the one that matters is the exercise, so none stands out. */
function Log({ show, marks }: { show: Extract<Show, { as: 'log' }>; marks: string[] }) {
  // A name can be in several lines. The newest one is what happened last.
  const first = show.events.findIndex((each) => marks.some((mark) => written(each).includes(mark)));
  return (
    <div className={styles.log}>
      <p className={styles.where}>{show.title}</p>
      {show.events.length === 0 && <p className={styles.sheet}>Nothing in it from this week.</p>}
      <ol>
        {show.events.map((each, i) => {
          const here = i === first ? marks : [];
          return (
            <li key={`${each.at} ${each.id}`}>
              <p className={styles.when}>
                <span>{each.at}</span> <span>Event {each.id}</span> <span>{each.from}</span>
              </p>
              <p>
                <Marked text={each.says} marks={here} />
              </p>
              <div className={styles.rows}>
                {each.rows.map(([label, value]) => (
                  <p key={label + value}>
                    {label && <span className={parts.quiet}>{label}: </span>}
                    <Marked text={value} marks={here} />
                  </p>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A list where the size or the date is the point. The bar only repeats what the words say. */
function Amounts({ show, marks }: { show: Extract<Show, { as: 'amounts' }>; marks: string[] }) {
  return (
    <div className={styles.amounts}>
      <p className={styles.where}>{show.title}</p>
      {show.about && (
        <p className={styles.about}>
          <Marked text={show.about} marks={marks} />
        </p>
      )}
      <ul>
        {show.rows.map(({ name, says, full, detail }) => (
          <li key={name}>
            <p>
              <Marked text={name} marks={marks} />
            </p>
            {says && (
              <p className={styles.says}>
                <Marked text={says} marks={marks} />
              </p>
            )}
            {full !== undefined && (
              <span className={styles.bar} aria-hidden="true">
                <span style={{ width: `${Math.min(100, full * 100)}%` }} />
              </span>
            )}
            {detail && (
              <p className={styles.detail}>
                <Marked text={detail} marks={marks} />
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const written = ({ says, rows }: LoggedEvent) => [says, ...rows.flat()].join(' ');

/**
 * The certificate on one side, in the words of Windows' own window, and this computer on the other.
 * Each row is one of the three tests, and the learner does the comparing.
 */
function Certificate(props: { machine: string; show: CertificateView; marks: string[] }) {
  const { machine, show, marks } = props;
  const rows = [
    {
      test: 'Name',
      says: { 'Issued to': show.issuedTo },
      here: 'It asked for',
      value: show.asked,
    },
    {
      test: 'Issuer',
      says: { 'Issued by': show.issuedBy },
      here: '',
      value: show.trust,
    },
    {
      test: 'Dates',
      says: { 'Valid from': show.validFrom, to: show.validTo },
      here: 'Today is',
      value: show.today,
    },
  ];
  return (
    <div className={styles.certificate}>
      <p className={styles.where}>{machine}</p>
      {show.warning && <p className={styles.warning}>{show.warning}</p>}
      <table>
        <thead>
          <tr>
            <th scope="col" className={parts.hidden}>
              Test
            </th>
            <th scope="col">The certificate says</th>
            <th scope="col">On this laptop</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ test, says, here, value }) => (
            <tr key={test}>
              <th scope="row" className={parts.hidden}>
                {test}
              </th>
              <td>
                {Object.entries(says).map(([label, said]) => (
                  <p key={label}>
                    {label} <Whole text={said} marks={marks} />
                  </p>
                ))}
              </td>
              <td>
                {here} <Whole text={value} marks={marks} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A name or a date, which moves to the next line in one piece if it can. */
function Whole({ text, marks }: { text: string; marks: string[] }) {
  return (
    <span className={styles.word}>
      <Marked text={text} marks={marks} />
    </span>
  );
}
