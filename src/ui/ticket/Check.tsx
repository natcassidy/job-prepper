import type { Step, StepState } from '../../engine/contract';
import { fact } from '../../engine/learn';
import { readings } from '../../engine/read';
import { checkOf, type Entry, ran, same, stepOf } from '../../engine/run';
import { partOf } from '../../world/classroom';
import { Icon } from '../parts/Icon';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { Rang } from '../shift/Rang';
import { Took } from './ClassClock';
import { Console } from './Console';
import { Cost } from './Cost';
import { usePlaying } from './context';
import { Findings } from './Findings';
import { GuideLine } from './GuideLine';
import { guide } from './guide';
import { Places } from './Places';
import { Reading } from './Reading';
import { Controls, Room } from './Room';
import styles from './ticket.module.css';
import { Ways } from './Ways';

/** The second stage: one step of the chain, and everything it can be tested with. */
export function Check() {
  const { ticket, run, next, typing, wide } = usePlaying();
  const latest = useLatest();
  const step = stepOf(ticket, run.step);
  if (!step) return <Choose />;

  // Once this step is done, the way on is at the end of it.
  const leaving = next && 'step' in next ? next.step !== step.id : !!next;
  const typed = run.log.findLast(({ shown }) => shown.length > 0)?.event;
  // On a narrow screen the question goes right under what it's about.
  const underConsole = typed?.do === 'act' && !!typed.typed && typed.action.do === 'run' && !latest;

  return (
    <>
      <div>
        <h2 tabIndex={-1} data-focus="panel">
          {step.label}
        </h2>
        <p className={parts.quiet}>
          <TermText>{step.about}</TermText>
        </p>
      </div>

      {!typing && !leaving && <GuideLine />}
      {!typing && <Checks step={step} />}
      {ticket.clock ? (
        <>
          {!typing && <Result />}
          <Room during={during(latest)} />
          {typing && !wide && <Hand />}
        </>
      ) : (
        <Result />
      )}
      {typing && !ticket.clock && (
        <>
          {!wide && !underConsole && <Reading />}
          {!wide && <Ways />}
          <Console />
          {!wide && underConsole && <Reading />}
          <Places />
        </>
      )}
      {!(typing && wide) && <Verdict step={step} />}
      {leaving && <GuideLine />}
    </>
  );
}

/** Whether the step works, once it's been tested. Beside the console, when there's room there. */
export function Verdict({ step }: { step: Step }) {
  const { run, send, next } = usePlaying();
  const found = Object.values(run.marks).includes('broken');
  return (
    <>
      <Judge step={step} />
      {found && !next && !run.named && (
        <div>
          <button
            type="button"
            className={parts.mainButton}
            onClick={() => send({ do: 'go', stage: 'fix' }, 'panel')}
          >
            Name the cause
          </button>
        </div>
      )}
    </>
  );
}

/** What's worth showing above the work: the last thing that was opened, or one looked back at. */
export function useLatest(): Entry | undefined {
  const { ticket, run, typing, view, part, movedOn } = usePlaying();
  const chosen = view === null ? undefined : run.log[view];
  if (!typing) {
    const checks = stepOf(ticket, run.step)?.checks ?? [];
    const isHere = (entry: Entry) =>
      entry.event.do === 'act' &&
      entry.shown.some((shown) => checks.some((check) => same(check.action, shown.action)));
    return chosen && isHere(chosen) ? chosen : run.log.findLast(isHere);
  }
  if (chosen) return chosen;
  const at = run.log.findLastIndex(({ event }) => event.do === 'act');
  const last = run.log[at];
  // Typed output stays in the console.
  if (last?.event.do !== 'act' || last.event.action.do === 'run' || last.shown.length === 0) {
    return undefined;
  }
  // It stays for as long as there's a question about it, and until something else is done.
  if (readings(ticket, run, at).length > 0) return last;
  const over = run.log
    .slice(at + 1)
    .some(({ event }) => !['read', 'point', 'hint'].includes(event.do));
  if (over || movedOn) return undefined;
  // In the room, putting down one part takes its result away with it.
  return !ticket.clock || partOf(last.event.action) === part ? last : undefined;
}

/** What the last thing opened or tried showed. */
export function Result() {
  const { ticket, run, inShift, typing } = usePlaying();
  const latest = useLatest();
  if (!latest) return null;
  const check = stepOf(ticket, run.step)?.checks.find((each) =>
    same(each.action, latest.shown[0]?.action),
  );
  return (
    <section
      key={run.log.indexOf(latest)}
      tabIndex={-1}
      data-focus="output"
      aria-label={typing ? 'Result' : `Result: ${check?.label}`}
    >
      <Findings entry={latest} />
      <Took entry={latest} />
      {inShift && <Rang here={ticket} entry={latest} />}
    </section>
  );
}

/** Classroom tickets: what can be done with the part in hand, and what came of it. */
export function Hand() {
  return (
    <>
      <Controls />
      <Result />
      <Reading />
    </>
  );
}

/** After “Show me”: the checks as buttons, with the next one standing out. */
function Checks({ step }: { step: Step }) {
  const { run, send, next } = usePlaying();
  return (
    <fieldset className={styles.group}>
      <legend>Checks for this step</legend>
      <div className={parts.row}>
        {step.checks.map((check) => {
          const isNext = next?.move === 'check' && next.check === check.id;
          return (
            <button
              key={check.id}
              type="button"
              className={isNext ? parts.mainButton : parts.button}
              onClick={() => send({ do: 'act', action: check.action }, 'output')}
            >
              {check.label}
              {ran(run, check.action) && <span className={styles.cost}>done</span>}
              <Cost actions={[check.action]} />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Before any step has been opened. Where to start is the learner's to decide. */
function Choose() {
  const { ticket, send, typing, wide } = usePlaying();
  return (
    <>
      <div>
        <h2 tabIndex={-1} data-focus="panel">
          Where do you want to start?
        </h2>
        <p className={parts.quiet}>
          One of these isn’t working. Pick any of them to see what it does and test it. You can
          change to another whenever you like.
        </p>
      </div>
      {ticket.clock && <Room />}
      <ul className={styles.starts}>
        {ticket.steps.map(({ id, label, term }) => (
          <li key={id}>
            <button
              type="button"
              className={parts.button}
              onClick={() => send({ do: 'open', step: id }, 'panel')}
            >
              {label} <span className={styles.cost}>{term}</span>
            </button>
          </li>
        ))}
      </ul>
      {typing && ticket.clock && !wide && <Hand />}
      <GuideLine />
    </>
  );
}

/** How the room looked while the last thing was being tried. */
function during(entry: Entry | undefined) {
  const show = entry?.shown.at(-1)?.show;
  return show?.as === 'document' ? show.room : undefined;
}

/** Marks the step. Without evidence, asks for some, and never says which check would give it. */
function Judge({ step: at }: { step: Step }) {
  const { ticket, run, send, next } = usePlaying();
  const step = at.id;
  const marked = run.marks[step];
  const last = run.log.at(-1);
  const refused =
    last?.event.do === 'mark' && last.event.step === step && last.reply.is === 'no-evidence'
      ? last.reply
      : null;
  // Just marked, with nothing said yet about where to go from there.
  const settled =
    last?.event.do === 'mark' && last.event.step === step && last.reply.is === 'marked' && !next
      ? last.event.as
      : null;
  const settles = next?.move === 'check' && next.step === step && next.check;

  const unread = refused && run.log.some((_, i) => readings(ticket, run, i).length > 0);

  // The next move is drawn elsewhere on the screen. Someone who can't see it change hears it here.
  const onward = last?.event.do === 'mark' && last.reply.is === 'marked' && next;

  const choice = (as: StepState, label: string) => {
    const isNext = next?.move === 'mark' && next.step === step && next.as === as;
    const on = marked === as;
    return (
      <button
        type="button"
        className={isNext ? parts.mainButton : parts.button}
        aria-pressed={on}
        data-state={as}
        onClick={() => send({ do: 'mark', step, as: on ? null : as })}
      >
        <Icon name={as} />
        {label}
      </button>
    );
  };

  return (
    <div className={styles.judge}>
      <p id="judge">Is this step working?</p>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset can't sit on one line with its question */}
      <div className={parts.row} role="group" aria-labelledby="judge">
        {choice('working', 'Working')}
        {choice('broken', 'Broken')}
      </div>
      <p className={styles.reply} role="status">
        {settled &&
          !run.named &&
          (settled === 'working'
            ? 'That leaves the others. Which one could you test next?'
            : 'That’s where it stops. Do your notes say why? If not, there’s more to find out here.')}
        {onward && <span className={parts.hidden}>Next: {guide(ticket, run, onward)?.does}</span>}
        {refused && (
          <>
            <b>What tells you that?</b>{' '}
            {refused.result
              ? `“${fact(ticket, refused.result).note}” is true. But something before it made that happen, and that’s the broken step.`
              : refused.against
                ? `Your notes say otherwise: ${fact(ticket, refused.against).note}.`
                : settles
                  ? `Nothing in your notes shows it yet. Next: “${checkOf(ticket, settles).label}”.`
                  : unread
                    ? 'Nothing in your notes shows it yet. You’ve run something and not said what it told you.'
                    : at.checks.every(({ action }) => ran(run, action))
                      ? 'Nothing in your notes shows it. These checks can’t settle this step by themselves, so follow what they told you to another one.'
                      : 'Nothing in your notes shows it yet. What could you check here?'}
          </>
        )}
      </p>
    </div>
  );
}
