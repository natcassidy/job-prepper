import { useState } from 'react';
import type { Ticket } from '../../engine/contract';
import { opening, start } from '../../engine/run';
import { begin, chasing, minute, over, type Shift as ShiftData } from '../../engine/shift';
import { draw } from '../../progress/draw';
import { keepShift } from '../../progress/store';
import { cards } from '../../tickets';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { store, useProgress } from '../progress';
import { Unknown } from '../shell/Unknown';
import { inShift } from '../ticket/place';
import { Playthrough, Rewritten, useCaughtUp } from '../ticket/Ticket';
import { useTicket, useTickets } from '../tickets';
import { Over } from './Over';
import styles from './Shift.module.css';
import { Strip, sayMinute } from './Strip';
import { sayGo, sayState } from './words';

/** The shift's own page: the way in, then the queue, then the look back. */
export function Shift() {
  const { shift } = useProgress().saved;
  const tickets = useTickets();
  const find = (id: string) => tickets.find((ticket) => ticket.id === id);
  // A ticket or a cause that has gone since the shift began can't be worked on.
  const fits = shift?.calls.every(({ ticket, cause }) =>
    find(ticket)?.causes.some(({ id }) => id === cause),
  );
  if (!shift || !fits) return <Before tickets={tickets} />;
  const calls = shift.calls.flatMap((call) => {
    const ticket = find(call.ticket);
    return ticket ? [{ call, ticket }] : [];
  });
  return over(shift) ? <Over shift={shift} calls={calls} /> : <Queue shift={shift} calls={calls} />;
}

/** What a shift is, and the button that starts one. */
function Before({ tickets }: { tickets: Ticket[] }) {
  const { saved } = useProgress();
  const [at] = useState(() => new Date().toISOString());
  const drawn = draw(cards, saved, at);

  function begins() {
    const chosen = (drawn ?? []).flatMap(({ ticket: id, cause, round }) => {
      const ticket = tickets.find((each) => each.id === id);
      return ticket ? [{ ticket, cause, round }] : [];
    });
    store.update(keepShift(begin(chosen, at)));
  }

  return (
    <Page title="A mixed shift">
      <div className={parts.reading}>
        <p>
          Three people call at once, about three different things. You decide who comes first, and
          you can change your mind at any time.
        </p>
      </div>
      <ul className={styles.rules}>
        <li>
          You’ve met each of these problems before. The cause is one you’ve seen, but not which.
        </li>
        <li>
          One clock runs for all three. On a server, a check takes a minute and a change takes two.
          In a classroom, each thing says what it takes. Asking, reading and thinking take no time.
        </li>
        <li>
          Each call comes from a day of its own, so the dates on the machines won’t match. Go by the
          minutes.
        </li>
        <li>You can leave in the middle, and carry on another day.</li>
      </ul>
      {drawn ? (
        <button type="button" className={parts.mainButton} onClick={begins}>
          Start the shift
        </button>
      ) : (
        <p className={parts.reading}>
          <b>Not yet.</b> A shift needs three tickets you’ve finished a round of, from three
          different callers and about three different things. <a href="#today">Today</a> says which
          comes next.
        </p>
      )}
    </Page>
  );
}

export interface Known {
  call: ShiftData['calls'][number];
  ticket: Ticket;
}

/** Three callers in their own words. It doesn't say what any of them is about, or which to take. */
function Queue({ shift, calls }: { shift: ShiftData; calls: Known[] }) {
  return (
    <Page title="Your three calls">
      <p className={parts.reading}>
        <b>{sayMinute(minute(shift))}</b>{' '}
        {calls.some(({ call }) => call.began !== undefined)
          ? 'Who’s next?'
          : 'Who comes first? A question to each of them costs nothing.'}
      </p>
      <ul className={styles.queue}>
        {calls.map(({ call, ticket }) => (
          <li key={ticket.id} className={parts.card}>
            <h2>
              {ticket.caller.name}, {ticket.caller.role.toLowerCase()}
            </h2>
            <p>“{opening(ticket, call.run ?? start(ticket, call.cause, 'solo', true))}”</p>
            {chasing(shift, call) && (
              <p>
                <span className={parts.quiet}>Just now: </span>“{ticket.shift.chases}”
              </p>
            )}
            <p className={parts.quiet}>{sayState(ticket, call)}</p>
            {call.run && (
              <a className={parts.button} href={`#shift/${ticket.id}`}>
                {sayGo(ticket, call)}
              </a>
            )}
          </li>
        ))}
      </ul>
    </Page>
  );
}

/** One of the calls, on the same screen as any other ticket. */
export function Call({ id }: { id: string }) {
  const ticket = useTicket(id);
  const { shift } = useProgress().saved;
  const call = shift?.calls.find((each) => each.ticket === id);
  const run = useCaughtUp(ticket, call?.run ?? undefined, inShift);
  if (!call) return <Unknown />;
  if (run === undefined) {
    return (
      <Page title="This one is closed and written up">
        <a className={parts.mainButton} href="#shift">
          All three calls
        </a>
      </Page>
    );
  }
  if (run === null) return <Rewritten ticket={ticket} place={inShift} />;
  return <Playthrough ticket={ticket} run={run} place={inShift} above={<Strip here={id} />} />;
}
