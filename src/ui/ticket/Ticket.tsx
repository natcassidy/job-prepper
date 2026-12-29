import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Ticket as TicketData } from '../../engine/contract';
import { fact } from '../../engine/learn';
import { next as nextMove } from '../../engine/moves';
import {
  catchUp,
  causeOf,
  type Event,
  fits,
  fromCaller,
  proven,
  type Run,
  ran,
  type Stage,
  same,
  start,
  stepState,
} from '../../engine/run';
import { nextRun } from '../../progress/schedule';
import { type Part, partOf } from '../../world/classroom';
import { Chain } from '../parts/Chain';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { useMedia } from '../parts/useMedia';
import { useProgress } from '../progress';
import { useTicket } from '../tickets';
import { Aside } from './Aside';
import { Check } from './Check';
import { ClassClock } from './ClassClock';
import { type Focus, type Playing, PlayingContext } from './context';
import { Fix } from './Fix';
import { Help } from './Help';
import { alone, type Place } from './place';
import { firstPart, stepWith } from './roomSteps';
import { Shortcuts } from './Shortcuts';
import { TheCall } from './TheCall';
import styles from './ticket.module.css';
import { WriteUp } from './WriteUp';

const stages: { stage: Stage; label: string }[] = [
  { stage: 'ask', label: 'The call' },
  { stage: 'check', label: 'Check' },
  { stage: 'fix', label: 'Fix' },
  { stage: 'write', label: 'Write up' },
];

/** The Ticket screen: one run, from the call to the write-up. */
export function Ticket({ id }: { id: string }) {
  const ticket = useTicket(id);
  const { current, runs, shift } = useProgress().saved;
  const saved = current[ticket.id];
  // A new run is only saved once something has happened in it.
  const [fresh] = useState(() => {
    const { cause, round, again } = nextRun(ticket, runs);
    return start(ticket, cause, round, again);
  });
  // One left before the ticket was rewritten is brought up to date, if it can be.
  const run = useCaughtUp(ticket, saved, alone);
  if (run === null) return <Rewritten ticket={ticket} place={alone} />;
  const waits = shift?.calls.some((call) => call.ticket === ticket.id && call.run);
  return (
    <Playthrough
      ticket={ticket}
      run={run ?? fresh}
      place={alone}
      above={
        waits && (
          <p>
            This is a round by itself. {ticket.caller.name}’s call from your shift is kept apart, as
            you left it. <a href={`#shift/${ticket.id}`}>Go to that one</a>
          </p>
        )
      }
    />
  );
}

/** The saved run, or null when the ticket has changed too much for it. */
export function useCaughtUp(ticket: TicketData, saved: Run | undefined, place: Place) {
  const run = useMemo(
    () => (!saved || fits(ticket, saved) ? saved : catchUp(ticket, saved)),
    [ticket, saved],
  );
  useEffect(() => {
    if (run && run !== saved) place.put(run);
  }, [run, saved, place]);
  return run;
}

export function Rewritten({ ticket, place }: { ticket: TicketData; place: Place }) {
  return (
    <Page title={ticket.title}>
      <p className={parts.reading}>
        This ticket has been rewritten since you left it, so your place in it no longer fits.
        Everything you’ve finished is still in your Notebook.
      </p>
      <button type="button" className={parts.mainButton} onClick={() => place.drop(ticket.id)}>
        {place.inShift ? 'Leave this one out' : 'Start it again'}
      </button>
    </Page>
  );
}

export function Playthrough(props: {
  ticket: TicketData;
  run: Run;
  place: Place;
  above?: ReactNode; // about the shift, if there is one
}) {
  const { ticket, run, place, above } = props;
  const narrow = useMedia('(max-width: 699px)');
  const wide = !useMedia('(max-width: 999px)');
  const [view, setView] = useState<number | null>(null);
  const [picked, pick] = useState<Playing['picked']>({ cause: '', proof: [] });
  const [line, setLine] = useState('');
  const [held, setPart] = useState<Part | null>(null);
  const [target, setTarget] = useState<{ focus: Focus } | null>(null);
  const [opened, setOpened] = useState(-1); // how long the log was when a step was opened
  const screen = useRef<HTMLDivElement>(null);
  const focused = useRef<string | undefined>(undefined);
  const next = run.showing ? nextMove(ticket, run) : null;
  const explains = run.round === 'guided' || !!next;
  const typing = !next;
  const on = run.on ?? lastOn(run);
  // Opening another step puts down whatever was in hand.
  const part = held && stepWith(ticket, held)?.id === run.step ? held : firstPart(ticket, run.step);
  const moveTo = (to: string) => send({ do: 'move', to });
  const reading = view ?? run.log.findLastIndex(({ shown }) => shown.length > 0);

  // After the screen has changed, so there's something to move to.
  useEffect(() => {
    if (!target) return;
    const found = screen.current?.querySelector<HTMLElement>(`[data-focus="${target.focus}"]`);
    if (!found) return;
    found.focus({ preventScroll: true });
    const { top, bottom } = found.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) found.scrollIntoView({ block: 'start' });
  }, [target]);

  // Crossing into the phone layout rebuilds the panel, so what had focus needs it back.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the layout changes
  useLayoutEffect(() => {
    if (document.activeElement !== document.body || !focused.current) return;
    screen.current
      ?.querySelector<HTMLElement>(`[data-focus="${focused.current}"]`)
      ?.focus({ preventScroll: true });
  }, [narrow]);

  function send(event: Event, focus?: Focus) {
    const { before, after } = place.act(ticket, run, event);
    if (event.do !== 'write') setView(null);
    if (event.do === 'open' && event.step !== run.step) setOpened(run.log.length);
    // A stage that has just been unlocked opens at its top.
    const unlocked = after.stage !== before.stage || !!after.named !== !!before.named;
    if (focus) setTarget({ focus: unlocked ? 'panel' : focus });
  }

  function look(entry: number) {
    if (run.closed) return;
    if (entry === fromCaller) return send({ do: 'go', stage: 'ask' }, 'panel');
    const from = run.log[entry];
    if (!from) return;
    const { action } = from.shown[0] ?? {};
    if (action?.do === 'run') moveTo(action.on);
    if (action) setPart(partOf(action) ?? null);
    const step = ticket.steps.find((each) =>
      each.checks.some((check) => from.shown.some((shown) => same(shown.action, check.action))),
    );
    if (step) send({ do: 'open', step: step.id });
    send({ do: 'go', stage: 'check' });
    setView(entry);
    setTarget({ focus: 'output' });
  }

  const playing: Playing = {
    ticket,
    inShift: place.inShift,
    cause: causeOf(ticket, run.cause),
    run,
    send,
    next,
    explains,
    typing,
    wide,
    on,
    moveTo,
    line,
    setLine,
    part,
    setPart,
    view,
    look,
    reading,
    toReading: () => setTarget({ focus: 'reading' }),
    movedOn: opened === run.log.length,
    picked,
    pick,
  };
  const panels: Record<Stage, React.ReactNode> = {
    ask: <TheCall />,
    check: <Check />,
    fix: <Fix />,
    write: <WriteUp onFinish={() => place.finish(run)} />,
  };
  const work = (
    <section className={styles.panel}>
      {panels[run.stage]}
      <Help />
    </section>
  );
  const checking = run.stage === 'check';
  const inside = narrow && checking && run.step !== '';
  const live = proven(ticket, run);
  // The notes are in the form where the cause is named, so they aren't beside it as well.
  const naming = run.stage === 'fix' && !run.named;

  const chain = (
    <Chain
      caption={ticket.chainIntro}
      steps={ticket.steps.map(({ id, label, term, checks }) => ({
        id,
        name: label,
        term,
        status: stepState(ticket, run, id),
        // What was typed can have shown the same thing without being the same command. What the
        // caller said isn't a look: it would point at the step before anyone had been near it.
        looked:
          checks.some(({ action }) => ran(run, action)) ||
          run.notes.some(
            (note) => note.entry !== fromCaller && fact(ticket, note.fact).shows?.step === id,
          ),
      }))}
      open={checking ? run.step : undefined}
      next={next && 'step' in next && !(checking && next.step === run.step) ? next.step : undefined}
      live={live || run.closed}
      inside={inside ? work : undefined}
      {...(!run.closed && {
        onOpen: (step: string) => {
          send({ do: 'open', step });
          send({ do: 'go', stage: 'check' }, 'panel');
        },
      })}
    />
  );
  const beside = (
    <aside className={styles.panel} aria-label="Caller and notes">
      <Aside />
    </aside>
  );

  return (
    <PlayingContext value={playing}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: it only remembers what had focus */}
      <div
        ref={screen}
        onFocus={({ target }) => {
          focused.current = (target as HTMLElement).dataset.focus;
        }}
      >
        <Page
          title={ticket.title}
          beside={<Stages run={run} onGo={(stage) => send({ do: 'go', stage }, 'panel')} />}
        >
          {above}
          {narrow && !naming && (
            <details className={`${styles.fold} ${styles.drawer}`}>
              <summary>
                {ticket.caller.name}’s words and your notes ({run.notes.length})
              </summary>
              {beside}
            </details>
          )}
          <ClassClock />
          {chain}
          {!inside && (
            <div className={styles.layout} data-alone={naming}>
              {work}
              {!narrow && !naming && beside}
            </div>
          )}
          <Shortcuts
            work={!typing || run.closed ? null : ticket.clock ? 'room' : 'console'}
            toWork={() => {
              if (run.stage !== 'check' && !(run.stage === 'fix' && run.named)) {
                send({ do: 'go', stage: 'check' });
              }
              setTarget({ focus: 'console' });
            }}
          />
        </Page>
      </div>
    </PlayingContext>
  );
}

/** The computer the last command ran on, so a reload comes back to the same one. */
function lastOn(run: Run): string {
  const last = run.log.findLast(({ event }) => event.do === 'act' && event.action.do === 'run');
  return last?.event.do === 'act' && last.event.action.do === 'run'
    ? last.event.action.on
    : (Object.keys(run.world.machines ?? {})[0] ?? '');
}

function Stages({ run, onGo }: { run: Run; onGo: (stage: Stage) => void }) {
  return (
    <nav aria-label="Stages of this ticket">
      <ol className={styles.stages}>
        {stages.map(({ stage, label }) => {
          const here = stage === run.stage;
          const open = run.closed ? here : stage !== 'write';
          return (
            <li key={stage}>
              <button
                type="button"
                className={styles.stage}
                aria-current={here ? 'step' : undefined}
                disabled={!open}
                onClick={() => onGo(stage)}
              >
                {label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
