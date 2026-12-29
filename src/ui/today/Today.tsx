import type { Group, Round } from '../../engine/contract';
import type { Shift } from '../../engine/shift';
import { calls } from '../../network/calls';
import { opener } from '../../progress/draw';
import {
  dayOf,
  type NextRun,
  type Offer,
  plan,
  type Standing as Stands,
  sayDay,
  standing,
} from '../../progress/schedule';
import { cards } from '../../tickets';
import { Chain, type ChainStep } from '../parts/Chain';
import { download } from '../parts/download';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { Standing } from '../parts/Standing';
import { store, useProgress } from '../progress';
import { sayOpener } from '../shift/words';
import styles from './Today.module.css';
import { useToday } from './useToday';

// An everyday example, so it can't give away anything about a real ticket.
const lamp: ChainStep[] = [
  { id: 'wall', name: 'Power at the wall', term: 'Outlet', status: 'working' },
  { id: 'cord', name: 'Along the cord', term: 'Cord', status: 'working' },
  { id: 'switch', name: 'Through the switch', term: 'Switch', status: 'broken' },
  { id: 'bulb', name: 'Light the room', term: 'Bulb', status: 'unknown' },
];

/** What to do next, and one button for it. Everything else on the page is quieter. */
export function Today() {
  const { saved } = useProgress();
  const today = useToday();
  const { first, waiting, early } = plan(cards, saved, today);
  if (!first) return null;

  if (saved.shift) {
    // Everything else can wait: three people are.
    const others = [first, ...waiting].filter(({ reason }) => reason !== 'new');
    return (
      <>
        <Trouble />
        <Page title="Your shift isn’t over">
          <p className={parts.reading}>Everything is as you left it.</p>
          <div className={parts.offer}>
            <div>
              <h2>A mixed shift</h2>
              <p className={parts.quiet}>{left(saved.shift)}</p>
            </div>
            <a className={parts.mainButton} href="#shift">
              Carry on
            </a>
          </div>
        </Page>
        <Wires />
        <Waiting offers={others.filter(({ reason }) => reason !== 'early')} today={today} />
        <Every today={today} />
        <Labs />
      </>
    );
  }

  const isNew = saved.runs.length === 0 && first.reason === 'new';
  const doneToday = saved.runs.some((run) => dayOf(new Date(run.at)) === today);
  const rest = doneToday && (first.reason === 'new' || first.reason === 'due');
  const { title, says } = rest ? enough : words(first, early, today);

  return (
    <>
      <Trouble />
      {isNew ? (
        <Page title="Find the broken step">
          <p className={parts.reading}>
            Practise the calls that IT support gets at a teaching centre. Every ticket shows you the
            steps that have to work, and your job is to find the one that doesn’t, prove it and fix
            it. Then it comes back twice, with a different fault and less help each time.
          </p>
          <Chain caption="Say a lamp won’t light. Each of these has to work" steps={lamp} />
          <Card offer={first} />
        </Page>
      ) : (
        <Page title={title}>
          <p className={parts.reading}>{says}</p>
          <Card offer={first} quiet={rest} />
        </Page>
      )}

      <Wires />
      <Waiting offers={waiting} today={today} />
      {!isNew && <Mixed />}
      <Every today={today} />
      <Labs />
    </>
  );
}

const numbers = ['', 'One', 'Two', 'All three'];

function left({ calls }: Shift): string {
  const unwritten = calls.filter(({ run }) => run?.closed).length;
  const open = calls.filter(({ run }) => run && !run.closed).length;
  if (open + unwritten === 0)
    return 'All three are closed. What’s left is to look back at how it went.';
  const toWrite =
    unwritten === 1
      ? 'One call still needs writing up.'
      : `${numbers[unwritten]} calls still need writing up.`;
  if (open === 0) return toWrite;
  const toClose = open === 1 ? 'One call is still open.' : `${numbers[open]} calls are still open.`;
  return unwritten > 0 ? `${toClose} ${toWrite}` : toClose;
}

function Waiting({ offers, today }: { offers: Offer[]; today: number }) {
  if (offers.length === 0) return null;
  return (
    <section aria-labelledby="waiting" className={parts.others}>
      <h2 id="waiting">Also waiting</h2>
      <ul>
        {offers.map((each) => (
          <li key={each.ticket.id}>
            <a href={`#ticket/${each.ticket.id}`}>{each.ticket.title}</a>
            <span className={parts.quiet}>
              {each.reason === 'unfinished'
                ? 'You’ve started this one.'
                : `${named(each.next)}, ${since(each, today)}.`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The network, to open up and work on directly. It has no rounds, so it's never due. */
function Wires() {
  const { network = {} } = useProgress().saved;
  const found = calls.filter(({ id }) => id in network).length;
  const next = found > 0 && calls.find(({ id }) => !(id in network));
  return (
    <section aria-labelledby="wires" className={parts.others}>
      <h2 id="wires">Hands on</h2>
      <ul>
        <li>
          <a href="#network">The network</a>
          <span className={parts.quiet}>
            Open the devices, read their tables, type on them and move the cables.{' '}
            {found === 0
              ? `${calls.length} faults to find.`
              : found < calls.length
                ? `You’ve found ${found} of the ${calls.length} faults.`
                : `You’ve found all ${calls.length} faults. Each comes back in other places.`}
          </span>
        </li>
        {next && (
          <li>
            <a href={`#network/${next.id}`}>{next.title}</a>
            <span className={parts.quiet}>The next fault on it. {next.who} called.</span>
          </li>
        )}
      </ul>
    </section>
  );
}

/** Three calls at once. It's there from the first finished ticket on, so it's something to work towards. */
function Mixed() {
  const { saved } = useProgress();
  const missing = opener(cards, saved);
  return (
    <section aria-labelledby="mixed" className={parts.others}>
      <h2 id="mixed">Three at once</h2>
      <ul>
        <li>
          <a href="#shift">A mixed shift</a>
          <span className={parts.quiet}>
            {missing.length === 0
              ? 'Three calls come in together, from tickets you’ve met. You decide who comes first. About 40 minutes, and you can stop in between.'
              : `Three calls at once, from three people. ${sayOpener(missing)}`}
          </span>
        </li>
      </ul>
    </section>
  );
}

const enough = {
  title: 'One done today',
  says: 'What you’ve practised sticks better with a night in between. If you’d like to go on now, this comes next, and the network always has another fault.',
};

function words(first: Offer, early: Stands | null, today: number) {
  const { ticket, next, reason, due } = first;
  switch (reason) {
    case 'unfinished':
      return { title: 'Carry on where you left off', says: 'Everything is as you left it.' };
    case 'new':
      return { title: 'Ready for a new one', says: after.guided };
    case 'due':
      return next.again
        ? {
            title: 'Time for another look',
            says: 'You’ve seen all three faults on this one. This time it could be any of them, so go by what you find.',
          }
        : { title: 'Same complaint, different cause', says: after[next.round] };
    case 'early':
      return {
        title: 'Nothing is due today',
        says:
          early && due === null
            ? `“${early.ticket.title}” is the next to come back, ${on(early.due, today)}. If you’d like to do something now, here’s a new one.`
            : `“${ticket.title}” is the next to come back, ${on(due, today)}. Leaving it until then helps it stick, but you can do it now.`,
      };
  }
}

const after: Record<Round, string> = {
  guided:
    'Someone new is calling, about something new. You test it by hand, and what you find is explained once you’ve read it.',
  hints:
    'This round has the same caller and a different fault. This time nothing is explained unless you ask. There are hints if you want them.',
  solo: 'This round has the same caller and a different fault again. Nothing is explained until the end. Hints are still there.',
};

/** 'tomorrow', 'on Thursday'. */
function on(due: number | null, today: number): string {
  const day = sayDay(due ?? today, today);
  return /^(today|tomorrow)$/.test(day) ? day : `on ${day}`;
}

function since({ due }: Stands, today: number): string {
  const late = today - (due ?? today);
  return late > 0 ? `due since ${sayDay(due ?? today, today)}` : 'due today';
}

function named({ round, again }: NextRun): string {
  if (again) return 'A review';
  return {
    guided: 'Round 1, explained',
    hints: 'Round 2, with hints',
    solo: 'Round 3, on your own',
  }[round];
}

const rounds: Record<Round, string> = {
  guided: 'Round 1: you test by hand, and what you find is explained once you’ve read it.',
  hints: 'Round 2: you test by hand, and nothing is explained unless you ask.',
  solo: 'On your own: nothing is explained until the end.',
};

function Card({ offer, quiet = false }: { offer: Offer; quiet?: boolean }) {
  const { ticket, next, reason } = offer;
  const { saved } = useProgress();
  const round = saved.current[ticket.id]?.round ?? next.round;
  return (
    <div className={parts.offer}>
      <div>
        <h2>{ticket.title}</h2>
        <p className={parts.quiet}>
          {ticket.caller.name}, {ticket.caller.role.toLowerCase()}. About 20 minutes.{' '}
          {rounds[round]}
        </p>
      </div>
      <a className={quiet ? parts.button : parts.mainButton} href={`#ticket/${ticket.id}`}>
        {reason === 'unfinished' ? 'Carry on' : 'Start'}
      </a>
    </div>
  );
}

const groups: Record<Group, string> = {
  reach: 'Can’t reach it',
  'sign-in': 'Can’t get in',
  overnight: 'Broke overnight',
  classroom: 'Classroom',
};

/** The full list. Any ticket can be opened at any time. It never says what one is really about. */
function Every({ today }: { today: number }) {
  const { saved } = useProgress();
  return (
    <section aria-labelledby="every" className={styles.every}>
      <h2 id="every">Every ticket</h2>
      {Object.entries(groups).map(([group, name]) => {
        const mine = cards.filter((ticket) => ticket.group === group);
        if (mine.length === 0) return null;
        return (
          <div key={group}>
            <h3 id={`group-${group}`}>{name}</h3>
            <ul aria-labelledby={`group-${group}`}>
              {mine.map((ticket) => {
                const { status, next, due } = standing(ticket, saved.runs);
                return (
                  <li key={ticket.id}>
                    <div>
                      <a href={`#ticket/${ticket.id}`}>{ticket.title}</a>
                      <p className={parts.quiet}>
                        {ticket.caller.name}, {ticket.caller.role.toLowerCase()}
                      </p>
                    </div>
                    <div className={styles.where}>
                      <Standing status={status} />
                      <p className={parts.quiet}>
                        {saved.current[ticket.id]
                          ? 'You’ve started it'
                          : due !== null &&
                            (due <= today
                              ? `Next: ${named(next)}`
                              : `${named(next)}, ${on(due, today)}`)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

/** Only once every round is done, because an exercise shows each fault. */
function Labs() {
  const { runs } = useProgress().saved;
  const labs = cards.filter((ticket) => ticket.lab && standing(ticket, runs).next.again);
  if (labs.length === 0) return null;
  return (
    <section aria-labelledby="labs" className={parts.others}>
      <h2 id="labs">Try it on a real server</h2>
      <ul>
        {labs.map(({ id, title, lab }) => (
          <li key={id}>
            <a href={`#lab/${id}`}>{lab?.title}</a>
            <span className={parts.quiet}>
              About {lab?.minutes} minutes, on virtual machines of your own. It goes with “{title}
              ”.
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Says when progress can't be read or kept, and offers the original back. */
function Trouble() {
  const { trouble } = useProgress();
  if (!trouble) return null;
  return (
    <div className={parts.trouble} role="status">
      {trouble === 'unreadable' ? (
        <>
          <p>
            <b>Your saved progress couldn’t be read.</b> Nothing has been deleted. The app has set
            the original aside and started a new record.
          </p>
          <button
            type="button"
            className={parts.button}
            onClick={() => download('job-prepper-progress.json', store.damaged().at(-1) ?? '')}
          >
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
