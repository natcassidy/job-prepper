import { type ReactNode, useState } from 'react';
import type { LabStep } from '../../engine/contract';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { useProgress } from '../progress';
import { Command } from '../ticket/Command';
import { useTicket } from '../tickets';
import styles from './Lab.module.css';

/** An exercise for a real server, to follow in another window. Nothing here is checked or saved. */
export function Lab({ id }: { id: string }) {
  const ticket = useTicket(id);
  const { lab } = ticket;
  const { saved } = useProgress();
  const done = saved.runs.filter((run) => run.ticket === ticket.id).length;
  const [anyway, setAnyway] = useState(false);

  if (!lab) return null; // an address like that says there's nothing at it
  if (done < ticket.causes.length && !anyway) {
    return (
      <Page key="early" title={lab.title}>
        <p className={parts.reading}>
          This exercise gives away what goes wrong in “{ticket.title}”, and you haven’t played all
          of its rounds yet.
        </p>
        <div className={parts.row}>
          <a className={parts.mainButton} href={`#ticket/${ticket.id}`}>
            Play the ticket
          </a>
          <button type="button" className={parts.button} onClick={() => setAnyway(true)}>
            Show it anyway
          </button>
        </div>
      </Page>
    );
  }

  return (
    // The key makes it a new page, so focus goes to its heading.
    <Page key="lab" title={lab.title}>
      <p className={parts.reading}>
        <TermText>{lab.about}</TermText>
      </p>
      <p className={parts.quiet}>
        About {lab.minutes} minutes, once the virtual machines are ready. It goes with “
        {ticket.title}”.
      </p>
      {!lab.tried && (
        <p className={styles.untried}>
          <b>Nobody has run this on a real machine yet.</b> The steps were checked against
          Microsoft’s documentation and read through for gaps. If one doesn’t do what it says here,
          trust what’s on your screen.
        </p>
      )}
      <Part title="What you need">
        <ul className={styles.needs}>
          {lab.needs.map((need) => (
            <li key={need}>{need}.</li>
          ))}
        </ul>
        <p>
          Microsoft has a{' '}
          <a href="https://www.microsoft.com/evalcenter/evaluate-windows-server-2025">
            free evaluation copy of Windows Server
          </a>
          . Run it in whatever virtual machine program you have, such as Hyper-V. When it asks what
          to install, pick an option that says Desktop Experience, or you’ll get a server with no
          windows.
        </p>
      </Part>
      <Part title="Set it up">
        <Steps steps={lab.setUp} />
      </Part>
      <Part title="Break it">
        <Steps steps={lab.breakIt} />
      </Part>
      <Part title="Find it">
        <Steps steps={lab.findIt} />
      </Part>
      <Part title="Put it back">
        <Steps steps={lab.putItBack} />
      </Part>
    </Page>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.part}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Steps({ steps }: { steps: LabStep[] }) {
  return (
    <ol className={styles.steps}>
      {steps.map((step) => (
        <li key={step.do}>
          {step.on && <p className={styles.on}>{step.on}</p>}
          <p>{step.do}</p>
          {step.type?.map((command) => (
            <Line key={command} command={command} />
          ))}
          {step.expect && (
            <p className={parts.quiet}>
              <b>You should see:</b> {step.expect}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

/** One command, which wraps so all of it can be read, and copies as one line. */
function Line({ command }: { command: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = () =>
    navigator.clipboard.writeText(command).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  return (
    <div className={styles.line}>
      <code>
        <Command>{command}</Command>
      </code>
      <button type="button" onClick={copy}>
        Copy<span className={parts.hidden}> {command}</span>
      </button>
      <span role="status">
        {copied && 'Copied'}
        {copied === false && 'Couldn’t copy. Select the text instead'}
      </span>
    </div>
  );
}
