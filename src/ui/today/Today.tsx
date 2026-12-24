import type { Round, Ticket } from '../../engine/contract';
import { nextRun } from '../../progress/schedule';
import { tickets } from '../../tickets';
import { Chain, type ChainStep } from '../parts/Chain';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { store, useProgress } from '../progress';

// An everyday example, so it can't give away anything about a real ticket.
const lamp: ChainStep[] = [
  { id: 'wall', name: 'Power at the wall', term: 'Outlet', status: 'working' },
  { id: 'cord', name: 'Along the cord', term: 'Cord', status: 'working' },
  { id: 'switch', name: 'Through the switch', term: 'Switch', status: 'broken' },
  { id: 'bulb', name: 'Light the room', term: 'Bulb', status: 'unknown' },
];

export function Today() {
  const { saved } = useProgress();
  const unfinished = tickets.find(({ id }) => saved.current[id]);
  const rounds = (ticket: Ticket) => saved.runs.filter((run) => run.ticket === ticket.id).length;
  // The one last played until its three rounds are done, then the first that has some left.
  const last = tickets.find(({ id }) => id === saved.runs.at(-1)?.ticket);
  const first =
    last && rounds(last) < 3 ? last : (tickets.find((each) => rounds(each) < 3) ?? tickets[0]);
  const next = first && saved.runs.length > 0 ? nextRun(first, saved.runs) : null;
  const others = tickets.filter((ticket) => ticket !== (unfinished ?? first));
  // Only once every round is done, because an exercise shows each fault.
  const labs = tickets.filter((ticket) => ticket.lab && rounds(ticket) >= 3);

  return (
    <>
      <Trouble />
      {unfinished ? (
        <Page title="Carry on where you left off">
          <Offer
            ticket={unfinished}
            round={saved.current[unfinished.id]?.round ?? 'guided'}
            label="Carry on"
          />
        </Page>
      ) : first && next ? (
        <Page title={headings[rounds(first)] ?? 'Keep it fresh'}>
          <p className={parts.reading}>
            {rounds(first) < 3
              ? after[next.round]
              : 'You’ve seen all three faults. This time it could be any of them, so go by what you find.'}
          </p>
          <Offer ticket={first} round={next.round} label="Start" />
        </Page>
      ) : (
        <Page title="Find the broken step">
          <p className={parts.reading}>
            Every ticket shows you the steps that have to work, and your job is to find the one that
            doesn’t, prove it and fix it.
          </p>
          <Chain caption="Say a lamp won’t light. Each of these has to work" steps={lamp} />
          {first && <Offer ticket={first} round="guided" label="Start" />}
        </Page>
      )}
      {others.length > 0 && (
        <section aria-labelledby="others" className={parts.others}>
          <h2 id="others">Or play another one</h2>
          <ul>
            {others.map((ticket) => {
              const run = saved.current[ticket.id];
              const round = run?.round ?? nextRun(ticket, saved.runs).round;
              return (
                <li key={ticket.id}>
                  <a href={`#ticket/${ticket.id}`}>{ticket.title}</a>
                  <span className={parts.quiet}>
                    {ticket.caller.name}, {ticket.caller.role.toLowerCase()}.{' '}
                    {run ? 'You’ve started this one.' : about(ticket, round)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {labs.length > 0 && (
        <section aria-labelledby="labs" className={parts.others}>
          <h2 id="labs">Or try it on a real server</h2>
          <ul>
            {labs.map(({ id, title, lab }) => (
              <li key={id}>
                <a href={`#lab/${id}`}>{lab?.title}</a>
                <span className={parts.quiet}>
                  About {lab?.minutes} minutes, on a virtual machine of your own. It goes with “
                  {title}”.
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** By how many rounds of the ticket are done. */
const headings = [
  'Ready for a new one',
  'Same complaint, different cause',
  'Same complaint, different cause',
];

const after: Record<Round, string> = {
  guided: 'Someone new is calling, about something new. The first round shows you the way through.',
  hints:
    'The next round has the same caller and a different fault. You decide what to check, and there are hints if you want them.',
  solo: 'This round has the same caller and a different fault again. You type the checks yourself. Hints are still there.',
};

function about(ticket: Ticket, round: Round): string {
  if (round === 'guided') return 'Guided: every step is explained.';
  if (round === 'hints') return 'With hints: you choose what to check.';
  return ticket.clock
    ? 'On your own: you work with the room itself.'
    : 'On your own: you type the checks.';
}

function Offer({ ticket, round, label }: { ticket: Ticket; round: Round; label: string }) {
  return (
    <div className={parts.offer}>
      <div>
        <h2>{ticket.title}</h2>
        <p className={parts.quiet}>
          {ticket.caller.name}, {ticket.caller.role.toLowerCase()}. About 20 minutes.{' '}
          {about(ticket, round)}
        </p>
      </div>
      <a className={parts.mainButton} href={`#ticket/${ticket.id}`}>
        {label}
      </a>
    </div>
  );
}

/** Says when progress can't be read or kept, and offers the original back. */
function Trouble() {
  const { trouble } = useProgress();
  if (!trouble) return null;

  function download() {
    const file = new Blob([store.unreadable() ?? ''], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'job-prepper-progress.json';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className={parts.trouble} role="status">
      {trouble === 'unreadable' ? (
        <>
          <p>
            <b>Your saved progress couldn’t be read.</b> Nothing has been deleted. The app has set
            the original aside and started a new record.
          </p>
          <button type="button" className={parts.button} onClick={download}>
            Save a copy of the original
          </button>
        </>
      ) : (
        <p>
          <b>This browser isn’t letting the app save.</b> You can play, but your progress goes when
          you close this tab.
        </p>
      )}
    </div>
  );
}
