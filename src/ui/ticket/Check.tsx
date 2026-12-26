import type { Step, StepState } from '../../engine/contract';
import { fact } from '../../engine/learn';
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
import { Controls, Room } from './Room';
import styles from './ticket.module.css';

/** The second stage: one step of the chain, its checks, and what the last one showed. */
export function Check() {
  const { ticket, run, inShift, send, next, typing, view, part } = usePlaying();
  const step = stepOf(ticket, run.step);
  if (!step) return null;

  // Once this step is done, the way on is at the end of it.
  const leaving = next && 'step' in next ? next.step !== step.id : !!next;

  const isHere = (entry: Entry) =>
    entry.event.do === 'act' &&
    entry.shown.some((shown) => step.checks.some((check) => same(check.action, shown.action)));
  const chosen = view === null ? undefined : run.log[view];
  const last = run.log.at(-1);
  // Typed output stays in the console. Anything else that was opened shows above it.
  const opened =
    last?.event.do === 'act' && last.event.action.do !== 'run' && last.shown.length > 0
      ? last
      : undefined;
  // In the room, putting down one part takes its result away with it.
  const about = opened?.event.do === 'act' && partOf(opened.event.action);
  const inHand = !ticket.clock || about === part ? opened : undefined;
  const latest = typing
    ? (chosen ?? inHand)
    : chosen && isHere(chosen)
      ? chosen
      : run.log.findLast(isHere);
  const found = Object.values(run.marks).includes('broken');
  const after = ticket.steps
    .slice(ticket.steps.indexOf(step) + 1)
    .find(({ id }) => run.marks[id] === undefined);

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

      {ticket.clock && <Room during={during(latest)} />}
      {latest && (
        <section
          key={run.log.indexOf(latest)}
          tabIndex={-1}
          data-focus="output"
          aria-label={
            typing
              ? 'Result'
              : `Result: ${step.checks.find((check) => same(check.action, latest.shown[0]?.action))?.label}`
          }
        >
          <Findings entry={latest} />
          <Took entry={latest} />
          {inShift && <Rang here={ticket} entry={latest} />}
        </section>
      )}

      {!leaving && <GuideLine />}
      {typing && ticket.clock && <Controls />}
      {typing && !ticket.clock && (
        <>
          <Console />
          <Places />
        </>
      )}
      {!typing && (
        <fieldset className={styles.group}>
          <legend>Checks for this step</legend>
          <div className={parts.row}>
            {step.checks.map((check) => {
              const isNext = next?.move === 'check' && next.check === check.id;
              const done = ran(run, check.action);
              return (
                <button
                  key={check.id}
                  type="button"
                  className={isNext ? parts.mainButton : parts.button}
                  onClick={() => send({ do: 'act', action: check.action }, 'output')}
                >
                  {done && (
                    <span className={isNext ? undefined : parts.quiet}>
                      <Icon name="working" />
                      <span className={parts.hidden}>Done:</span>
                    </span>
                  )}
                  {check.label}
                  <Cost actions={[check.action]} />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <Judge step={step} />
      {leaving && <GuideLine />}
      {!found && !next && !run.named && run.marks[step.id] === 'working' && after && (
        <div>
          <button
            type="button"
            className={parts.button}
            onClick={() => send({ do: 'open', step: after.id }, 'panel')}
          >
            Go on to “{after.label}”
          </button>
        </div>
      )}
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

/** How the room looked while the last thing was being tried. */
function during(entry: Entry | undefined) {
  const show = entry?.shown.at(-1)?.show;
  return show?.as === 'document' ? show.room : undefined;
}

/** Marks the step. Without evidence, says what would settle it. */
function Judge({ step: at }: { step: Step }) {
  const { ticket, run, send, next } = usePlaying();
  const step = at.id;
  const marked = run.marks[step];
  const last = run.log.at(-1);
  const refused =
    last?.event.do === 'mark' && last.event.step === step && last.reply.is === 'no-evidence'
      ? last.reply
      : null;
  // In the Guided round there's only ever one suggestion on screen.
  const settles = next?.move === 'check' && next.step === step ? next.check : refused?.try;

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
        {onward && <span className={parts.hidden}>Next: {guide(ticket, run, onward)?.does}</span>}
        {refused && (
          <>
            <b>What tells you that?</b>{' '}
            {refused.result
              ? `“${fact(ticket, refused.result).note}” is true. But something before it made that happen, and that’s the broken step.`
              : refused.against
                ? `Your notes say otherwise: ${fact(ticket, refused.against).note}.`
                : settles
                  ? `Nothing in your notes shows it yet. ${next ? 'Next:' : 'Try'} “${checkOf(ticket, settles).label}”.`
                  : at.checks.every(({ action }) => ran(run, action))
                    ? 'Nothing in your notes shows it. These checks can’t settle this step by themselves, so follow what they told you to another one.'
                    : 'Nothing in your notes shows it. The answer is in another step.'}
          </>
        )}
      </p>
    </div>
  );
}
