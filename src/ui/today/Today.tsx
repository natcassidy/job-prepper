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
  const first = tickets[0];
  const next = first && saved.runs.length > 0 ? nextRun(first, saved.runs) : null;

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
        <Page title={saved.runs.length < 3 ? 'Same complaint, different cause' : 'Keep it fresh'}>
          <p className={parts.reading}>
            {saved.runs.length < 3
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
    </>
  );
}

const after: Record<Round, string> = {
  guided: '',
  hints:
    'The next round has the same caller and a different fault. You decide what to check, and there are hints if you want them.',
  solo: 'This round has the same caller and a different fault again. You type the checks yourself. Hints are still there.',
};

const about: Record<Round, string> = {
  guided: 'Guided: every step is explained.',
  hints: 'With hints: you choose what to check.',
  solo: 'On your own: you type the checks.',
};

function Offer({ ticket, round, label }: { ticket: Ticket; round: Round; label: string }) {
  return (
    <div className={parts.offer}>
      <div>
        <h2>{ticket.title}</h2>
        <p className={parts.quiet}>
          {ticket.caller.name}, {ticket.caller.role.toLowerCase()}. About 20 minutes. {about[round]}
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
