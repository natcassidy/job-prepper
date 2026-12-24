import { ticketById } from '../../tickets';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { useProgress } from '../progress';

const day = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long' });

/** The learner's own write-ups, newest first. */
export function Notebook() {
  const { writeUps } = useProgress().saved;
  if (writeUps.length === 0) {
    return (
      <Page title="Notebook">
        <p className={parts.reading}>
          Nothing here yet. Each ticket you close adds your write-up, until this is a cheat sheet in
          your own words.
        </p>
        <a className={parts.mainButton} href="#today">
          Go to Today
        </a>
      </Page>
    );
  }
  return (
    <Page title="Notebook">
      {writeUps.toReversed().map(({ ticket, at, what, fix, prevent }) => (
        <article key={at} className={parts.card}>
          <h2>{ticketById(ticket)?.title ?? 'A ticket that’s no longer here'}</h2>
          <p className={parts.quiet}>{day.format(new Date(at))}</p>
          <dl>
            <dt>What was wrong</dt>
            <dd>{what}</dd>
            <dt>What fixed it</dt>
            <dd>{fix}</dd>
            <dt>What would stop it happening again</dt>
            <dd>{prevent}</dd>
          </dl>
        </article>
      ))}
    </Page>
  );
}
