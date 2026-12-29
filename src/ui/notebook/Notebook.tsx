import { type ReactNode, use, useId, useState } from 'react';
import { notCovered } from '../../engine/skills';
import {
  commandLines,
  finds,
  skillLines,
  termsMet,
  withCalls,
  withoutTicket,
} from '../../progress/notebook';
import { fetchNotes } from '../network/load';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { Standing } from '../parts/Standing';
import { store, useProgress } from '../progress';
import { Command } from '../ticket/Command';
import { useTickets } from '../tickets';
import { Calls } from './Calls';
import { Keeping } from './Keeping';
import styles from './Notebook.module.css';
import { Shifts } from './Shifts';
import { WriteUps } from './WriteUps';

const parted = [
  'Write-ups',
  'Network',
  'Shifts',
  'Commands',
  'Terms',
  'Skills',
  'Your progress',
] as const;
type Part = (typeof parted)[number];

/** What the learner has collected. One part at a time, or everything that matches a search. */
export function Notebook() {
  const [part, setPart] = useState<Part>(() => {
    const { writeUps, network } = store.get().saved;
    return writeUps.length === 0 && network ? 'Network' : 'Write-ups';
  });
  const [search, setSearch] = useState('');
  const id = useId();
  const searching = search.trim() !== '';
  const found = useFound(searching ? search : '');
  const count = found.reduce((sum, each) => sum + each.count, 0);

  return (
    <Page
      title="Notebook"
      beside={
        <search className={styles.search}>
          <label htmlFor={id}>Search</label>
          <input
            id={id}
            type="search"
            value={search}
            onChange={({ target }) => setSearch(target.value)}
            autoComplete="off"
          />
        </search>
      }
    >
      <nav aria-label="Parts of the Notebook" className={styles.parts}>
        {parted.map((each) => (
          <button
            key={each}
            type="button"
            aria-current={!searching && each === part ? 'true' : undefined}
            onClick={() => {
              setPart(each);
              setSearch('');
            }}
          >
            {each}
          </button>
        ))}
      </nav>
      <p role="status" className={searching ? parts.quiet : parts.hidden}>
        {searching &&
          (count === 0
            ? `Nothing in your Notebook matches “${search.trim()}”.`
            : `${count} ${count === 1 ? 'match' : 'matches'} for “${search.trim()}”.`)}
      </p>
      {searching ? (
        found
          .filter((each) => each.count > 0)
          .map((each) => (
            <Section key={each.part} title={each.part} seen>
              {each.list}
            </Section>
          ))
      ) : part === 'Your progress' ? (
        <Section title={part}>
          <Keeping />
        </Section>
      ) : (
        found
          .filter((each) => each.part === part)
          .map((each) => (
            <Section key={each.part} title={each.part}>
              {each.count > 0 ? each.list : each.empty}
            </Section>
          ))
      )}
    </Page>
  );
}

/** The heading is only seen in a search. Otherwise the chosen part's button says the same. */
function Section(props: { title: Part; seen?: boolean; children: ReactNode }) {
  const { title, seen = false, children } = props;
  return (
    <section aria-label={title} className={styles.section}>
      <h2 className={seen ? undefined : parts.hidden}>{title}</h2>
      {children}
    </section>
  );
}

interface Found {
  part: Part;
  count: number;
  list: ReactNode;
  empty: ReactNode;
}

/** Each part, narrowed to what matches. */
function useFound(search: string): Found[] {
  const { saved } = useProgress();
  const tickets = useTickets();
  const title = (id: string) => tickets.find((ticket) => ticket.id === id)?.title;
  const writeUps = saved.writeUps
    .filter(({ ticket, what, fix, prevent }) => finds(search, title(ticket), what, fix, prevent))
    .toReversed();
  const shifts = (saved.shifts ?? [])
    .filter(({ words, order }) => finds(search, words, ...order.map((each) => title(each.ticket))))
    .toReversed();
  // Fetched only when there's something in it, so an empty Notebook stays light.
  const notes = saved.network && use(fetchNotes());
  const solved = notes?.foundFaults(saved.network) ?? [];
  const calls = solved.filter((call) => finds(search, call.title, notes?.wordsOf(call)));
  const commands = withCalls(commandLines(tickets, saved), solved).filter(({ command, used }) =>
    finds(search, command.name, command.summary, ...used.map(({ line }) => line)),
  );
  const terms = termsMet(tickets, saved, notes ? solved.map(notes.wordsOf) : []).filter(
    ({ name, words, means }) => finds(search, name, ...words, means),
  );
  const skills = skillLines(tickets, saved.runs).filter(({ skill }) => finds(search, skill));

  return [
    {
      part: 'Write-ups',
      count: writeUps.length,
      list: <WriteUps writeUps={writeUps} />,
      empty: (
        <Empty>
          Nothing here yet. Each ticket you close adds your write-up, until this is a cheat sheet in
          your own words.
        </Empty>
      ),
    },
    {
      part: 'Network',
      count: calls.length,
      list: <Calls calls={calls} />,
      empty: (
        <Empty to="#network" says="Open the network">
          Nothing here yet. Each fault you find on the network is kept here: what was wrong, a short
          way to it, and what would stop it happening again.
        </Empty>
      ),
    },
    {
      part: 'Shifts',
      count: shifts.length,
      list: <Shifts shifts={shifts} />,
      empty: (
        <Empty>
          Nothing here yet. After a mixed shift, this keeps the order you took the calls in, and
          what you’d do differently.
        </Empty>
      ),
    },
    {
      part: 'Commands',
      count: commands.length,
      list: (
        <ul className={styles.entries}>
          {commands.map(({ command, used }) => (
            <li key={command.name}>
              <h3>
                <code>{command.name}</code>
              </h3>
              <p>{command.summary}.</p>
              <ul className={styles.used}>
                {used.map(({ line, tickets }) => (
                  <li key={line}>
                    <code>
                      <Command>{line}</Command>
                    </code>
                    <p className={parts.quiet}>{tickets.map(({ title }) => title).join('. ')}</p>
                  </li>
                ))}
              </ul>
              <p>
                <a href={command.source}>
                  Microsoft’s page<span className={parts.hidden}> about {command.name}</span>
                </a>
              </p>
            </li>
          ))}
        </ul>
      ),
      empty: (
        <Empty>
          Nothing here yet. Every command you run is kept here, with what it answers and where you
          used it.
        </Empty>
      ),
    },
    {
      part: 'Terms',
      count: terms.length,
      list: (
        <dl className={styles.terms}>
          {terms.map(({ name, means }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{means}</dd>
            </div>
          ))}
        </dl>
      ),
      empty: (
        <Empty>
          Nothing here yet. The technical words you meet in a ticket are kept here, in plain ones.
        </Empty>
      ),
    },
    {
      part: 'Skills',
      count: skills.length,
      list: (
        <>
          <ul className={styles.skills}>
            {skills.map(({ skill, status, tickets }) => (
              <li key={skill}>
                <h3>{skill}</h3>
                <Standing status={status} />
                {tickets.length > 0 && (
                  <p className={parts.quiet}>
                    Practised in{' '}
                    {tickets.map(({ id, title }, i) => (
                      <span key={id}>
                        {i > 0 && ', '}
                        <a href={`#ticket/${id}`}>{title}</a>
                      </span>
                    ))}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {!search && (
            <>
              <p className={parts.quiet}>
                “Done alone” means you solved each of those tickets without help the last time you
                played it. It covers the kinds of fault you’ve met here, not the whole subject.
                Listening to callers and writing things up are in every ticket, so they aren’t
                listed.
              </p>
              <h3>Not covered yet</h3>
              <p className={parts.reading}>
                These come up in the same kind of job, and this app doesn’t teach them:{' '}
                {[...withoutTicket(tickets), ...notCovered].map(small).join(', ')}. If a job asks
                for one, plan to learn it somewhere else.
              </p>
            </>
          )}
        </>
      ),
      empty: null,
    },
  ];
}

/** For a name in the middle of a sentence. 'SQL' and 'Power Apps' keep their capitals. */
function small(name: string): string {
  return /^(\p{Lu}{2}|Power Apps|Windows)/u.test(name)
    ? name
    : name.charAt(0).toLowerCase() + name.slice(1);
}

function Empty(props: { children: ReactNode; to?: string; says?: string }) {
  const { children, to = '#today', says = 'Go to Today' } = props;
  return (
    <>
      <p className={parts.reading}>{children}</p>
      <div>
        <a className={parts.mainButton} href={to}>
          {says}
        </a>
      </div>
    </>
  );
}
