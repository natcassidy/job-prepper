import { useState } from 'react';
import type { Action, Fix as FixCard, Ticket } from '../../engine/contract';
import { fact } from '../../engine/learn';
import {
  type Applied,
  causeOf,
  type Entry,
  goals,
  idle,
  mostProof,
  nearly,
  passedBefore,
  type Run,
  ran,
  replaced,
  same,
  settled,
  unwanted,
} from '../../engine/run';
import { commandFor } from '../../world/console';
import { inWords } from '../../world/perform';
import { Icon } from '../parts/Icon';
import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { Rang } from '../shift/Rang';
import { Took } from './ClassClock';
import { Command } from './Command';
import { Console } from './Console';
import { Cost } from './Cost';
import { usePlaying } from './context';
import { Findings } from './Findings';
import { GuideLine } from './GuideLine';
import { mixed } from './mixed';
import { Places } from './Places';
import { Controls, Room } from './Room';
import styles from './ticket.module.css';

/** The third stage: name the cause and prove it, change something, then see that it worked. */
export function Fix() {
  return usePlaying().run.named ? <Repair /> : <Name />;
}

function Name() {
  const { ticket, run, send, picked, pick, next } = usePlaying();
  const causes = mixed([...ticket.causes, ...ticket.decoys], run.cause);
  const { cause, proof } = picked;
  const full = proof.length >= mostProof;
  const early = next && next.move !== 'name';

  return (
    <>
      <h2 tabIndex={-1} data-focus="panel">
        Name the cause
      </h2>
      <NameReply />
      <GuideLine />
      {run.notes.length === 0 ? (
        <p>You need something in your notes first. Run a check.</p>
      ) : (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            send({ do: 'name', cause, proof }, 'reply');
          }}
        >
          <div className={styles.naming}>
            <fieldset className={styles.group}>
              <legend>What’s wrong?</legend>
              {causes.map(({ id, label }) => (
                <label key={id} className={styles.option}>
                  <input
                    type="radio"
                    name="cause"
                    checked={cause === id}
                    onChange={() => pick({ cause: id, proof })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className={styles.group}>
              <legend>What proves it? Pick up to three notes</legend>
              {run.notes.map(({ fact: id }) => (
                <label key={id} className={styles.option}>
                  <input
                    type="checkbox"
                    checked={proof.includes(id)}
                    disabled={full && !proof.includes(id)}
                    onChange={({ target }) =>
                      pick({
                        cause,
                        proof: target.checked
                          ? [...proof, id]
                          : proof.filter((each) => each !== id),
                      })
                    }
                  />
                  {fact(ticket, id).note}
                </label>
              ))}
            </fieldset>
          </div>
          <div>
            <button
              type="submit"
              className={early ? parts.button : parts.mainButton}
              disabled={!cause || proof.length === 0}
            >
              Name the cause
            </button>
          </div>
        </form>
      )}
    </>
  );
}

function NameReply() {
  const { ticket, run } = usePlaying();
  const last = run.log.at(-1);
  if (last?.event.do !== 'name') return null;
  const { reply } = last;
  return (
    <div className={styles.message} tabIndex={-1} data-focus="reply">
      {reply.is === 'wrong' && (
        <>
          <p>
            <b>Not this time.</b>{' '}
            {reply.try
              ? 'Your notes don’t say either way, so that was a guess. There’s a check you haven’t run that would tell you.'
              : reply.says}
          </p>
          {reply.facts.length > 0 && (
            <p>From your notes: {reply.facts.map((id) => fact(ticket, id).note).join('. ')}.</p>
          )}
        </>
      )}
      {reply.is === 'thin' && (
        <p>
          <b>You may be right. What would prove it?</b> {reply.doubt}{' '}
          {reply.try ? 'You haven’t checked that yet.' : 'One of your other notes answers that.'}
        </p>
      )}
      {reply.is === 'no-proof' && (
        <p>
          <b>What proves it?</b> Pick the notes that settle it, three at most.
        </p>
      )}
    </div>
  );
}

function Repair() {
  const { ticket, run, send, next, typing, wide } = usePlaying();
  const states = goals(ticket, run);
  const works = states.every((state) => state === 'passing');
  const { proof, leads } = settled(ticket, run);
  const words = (ids: string[]) => ids.map((id) => fact(ticket, id).note).join('. ');

  return (
    <>
      <div>
        <h2 tabIndex={-1} data-focus="panel">
          Put it right
        </h2>
        <p>
          <b>The cause:</b> {causeOf(ticket, run.cause).label}.{' '}
          <span className={parts.quiet}>
            What proved it: {words(proof)}.
            {leads.length > 0 && ` This fits, but doesn’t prove it: ${words(leads)}.`}
          </span>
        </p>
      </div>
      {ticket.clock && <Room still={!typing} />}
      <Proof />
      <RepairReply />
      <GuideLine />

      {run.fixes.length > 0 && (
        <fieldset className={styles.group}>
          <legend>Did it work?</legend>
          <div className={parts.row}>
            {ticket.goal.map((goal, i) => {
              const isNext = next?.move === 'prove' && next.goal === i;
              const state = states[i];
              return (
                <button
                  key={goal.label}
                  type="button"
                  className={isNext ? parts.mainButton : parts.button}
                  onClick={() => send({ do: 'act', action: goal.action }, 'output')}
                >
                  {state !== 'not run' && (
                    <span className={state === 'passing' ? styles.done : styles.failed}>
                      <Icon name={state === 'passing' ? 'working' : 'broken'} />
                      <span className={parts.hidden}>
                        {state === 'passing' ? 'Works:' : 'Still fails:'}
                      </span>
                    </span>
                  )}
                  {goal.label}
                </button>
              );
            })}
            <button
              type="button"
              className={
                works && (!next || next.move === 'close') ? parts.mainButton : parts.button
              }
              onClick={() => send({ do: 'close' }, 'reply')}
            >
              Close the ticket
            </button>
          </div>
        </fieldset>
      )}

      {!wide && <Changes />}
      {typing && ticket.clock && <Controls />}
      {typing && !ticket.clock && (
        <>
          <section aria-label="Console">
            <Console />
          </section>
          <Places />
        </>
      )}
    </>
  );
}

/** Everything that could be changed, and what has been. */
export function Changes() {
  const { ticket, run, typing } = usePlaying();
  if (!run.named) return null;
  return (
    <>
      <section aria-labelledby="fixes" className={styles.group}>
        <h3 id="fixes">What you could change</h3>
        {typing && !ticket.clock && (
          <p className={parts.quiet}>
            Decide which one, then do it by hand. Opening one says how, and what it risks.
          </p>
        )}
        <ul className={styles.cards}>
          {mixed(ticket.fixes, run.cause).map((fix) => (
            <Card key={fix.id} fix={fix} />
          ))}
          {run.fixes
            .filter((each) => !each.fix)
            .map((each) => (
              <Typed key={each.entry} change={each} />
            ))}
        </ul>
      </section>
      <Held />
    </>
  );
}

const list = (items: string[]) => new Intl.ListFormat('en-GB').format(items);

function RepairReply() {
  const { ticket, run } = usePlaying();
  const last = run.log.at(-1)?.reply;
  const reply = last?.is;
  const states = goals(ticket, run);
  const left = ticket.goal.filter((_, i) => states[i] !== 'passing');
  const works = states.includes('passing');
  const failing = ticket.goal.find((_, i) => states[i] === 'failing');
  if (!last || !['undone', 'not-proven', 'harm', 'half'].includes(last.is)) return null;
  return (
    <div className={styles.message} tabIndex={-1} data-focus="reply">
      {last.is === 'undone' && (
        <p>
          {last.forGood
            ? 'You’re back to before that. At work, there would be no way back. '
            : 'Undone. '}
          {last.lost
            ? `“${ticket.fixes.find(({ id }) => id === last.lost)?.label}” was made from it, so that’s gone too. To have it again, do both again.`
            : run.fixes.length > 0
              ? 'What else you changed is still in place.'
              : 'Everything is back as it was.'}
        </p>
      )}
      {last.is === 'half' && (
        <p>
          <b>It works, and there’s one thing left to do.</b>{' '}
          {ticket.fixes.find(({ id }) => id === last.fix)?.half}
        </p>
      )}
      {reply === 'not-proven' && works && !failing && (
        <p>
          <b>Nearly.</b> What you’ve tried works. Still to see:{' '}
          {list(left.map(({ label }) => `“${label}”`))}. {left.length === 1 && left[0]?.why}
        </p>
      )}
      {reply === 'not-proven' && works && failing && (
        <p>
          <b>Not yet.</b> “{failing.label}” still doesn’t show what it should. {failing.why}
        </p>
      )}
      {reply === 'not-proven' && !works && (
        <p>
          <b>Not yet.</b>{' '}
          {passedBefore(ticket, run)
            ? 'You’ve changed something since you last looked, so look again:'
            : 'Before you close the ticket, see it work:'}{' '}
          {list(ticket.goal.map(({ label }) => `“${label}”`))}.
        </p>
      )}
      {reply === 'harm' && (
        <p>
          <b>
            {states.every((state) => state === 'passing')
              ? 'It works, but it can’t stay like this.'
              : 'One of your changes can’t stay.'}
          </b>{' '}
          Undo the one that says so first.
        </p>
      )}
    </div>
  );
}

/** What the last change or the last re-run check showed. */
function Proof() {
  const { ticket, run, inShift, cause, explains } = usePlaying();
  const isGoal = (entry: Entry) =>
    entry.shown.some((shown) => ticket.goal.some((goal) => same(goal.action, shown.action)));
  // Until something changes, an old result here would read as if it had just come in.
  const latest = run.changedAt > 0 ? run.log.slice(run.changedAt).findLast(isGoal) : undefined;
  const change = run.log[run.changedAt - 1];
  const last = run.log.at(-1);
  // Something can still be looked up on the way to a fix, such as an address.
  const opened = last?.event.do === 'act' && last.event.action.do === 'look' ? last : undefined;
  const entry = opened ?? latest ?? (change?.reply.is === 'fixed' ? change : undefined);
  if (!entry) return null;

  const failing = goals(ticket, run).includes('failing');
  const newest = run.fixes.at(-1)?.fix;
  // On your own, the reason waits for the review. A hint would give it now.
  const surprise =
    failing &&
    entry === latest &&
    (run.round !== 'solo' || run.showing) &&
    (cause.notYet?.find(({ after }) => after === newest)?.says ??
      (explains && nearly(ticket, run)?.done === 0
        ? 'You used a command that can put this right, and something in it doesn’t fit. Compare each part of what you typed with what you found out.'
        : undefined));
  // What was typed is in the console, with its answer.
  const typed = entry.event.do === 'act' && entry.event.typed && entry.event.action.do === 'run';
  if (typed && !surprise) return null;
  return (
    <section tabIndex={-1} data-focus="output" aria-label="Result">
      {!typed && <Findings entry={entry} />}
      {surprise && (
        <p className={styles.proved}>
          <span>
            <TermText>{surprise}</TermText>
          </span>
        </p>
      )}
      {inShift && !typed && (
        <>
          <Took entry={entry} />
          <Rang here={ticket} entry={entry} />
        </>
      )}
    </section>
  );
}

/** Something typed that isn't one of the ticket's own fixes, so that it can still be undone. */
function Typed({ change }: { change: Applied }) {
  const { ticket, run, send, next } = usePlaying();
  const refused = refusal(ticket, run, change);
  const title = ticket.clock ? 'Something else you changed' : 'Something you typed';
  const mustGo = next?.move === 'undo' && next.entry === change.entry;
  return (
    <li className={styles.card}>
      <div className={styles.inside} data-typed>
        <h4>{title}</h4>
        <ul className={styles.commands}>
          {change.actions.map((action) => (
            <Does key={JSON.stringify(action)} action={action} />
          ))}
        </ul>
        {refused && (
          <p>
            <b>This can’t stay.</b> {refused}
          </p>
        )}
        <button
          type="button"
          className={mustGo ? parts.mainButton : parts.button}
          aria-label={`Undo: ${title}`}
          onClick={() => send({ do: 'undo', entry: change.entry }, 'reply')}
        >
          Undo
        </button>
      </div>
    </li>
  );
}

/** Why a change can't stay, once closing the ticket was refused because of it. */
function refusal(ticket: Ticket, run: Run, change: Applied): string | undefined {
  const refused = run.log.some(({ reply }) => reply.is === 'harm' && reply.entry === change.entry);
  const bad = refused && unwanted(ticket, run);
  return bad && bad.entry === change.entry ? bad.says : undefined;
}

/** Changes typed before the cause was named. They were held, and can be run now. */
function Held() {
  const { ticket, run, send } = usePlaying();
  const held = run.log.flatMap(({ event, reply }) =>
    event.do === 'act' && reply.is === 'held' ? [event.action] : [],
  );
  // One that's also on a card above is only offered there.
  const listed = ticket.fixes.flatMap(({ actions }) => (actions.length === 1 ? actions : []));
  const waiting = held.filter(
    (action, i) =>
      !ran(run, action) &&
      !(ticket.clock && listed.some((each) => same(each, action))) &&
      held.findIndex((each) => same(each, action)) === i,
  );
  if (waiting.length === 0) return null;
  return (
    <section aria-labelledby="held" className={styles.group}>
      <h3 id="held">{ticket.clock ? 'You wanted to do this earlier' : 'You typed this earlier'}</h3>
      <p className={parts.quiet}>
        That was before you knew the cause. It may not be what you’d do now.
      </p>
      {waiting.map((action) => (
        <div key={JSON.stringify(action)} className={styles.held}>
          <ul className={styles.commands}>
            <Does action={action} />
          </ul>
          <button
            type="button"
            className={parts.button}
            onClick={() => send({ do: 'act', action, typed: true }, 'output')}
          >
            {ticket.clock ? 'Do it now' : 'Run it now'}
            <Cost actions={[action]} />
          </button>
        </div>
      ))}
    </section>
  );
}

/** One possible change. Its name first: opening it shows exactly what it would do. */
function Card({ fix }: { fix: FixCard }) {
  const { ticket, run, send, next, typing } = usePlaying();
  const placed = run.fixes.findLast((each) => each.fix === fix.id);
  const nothing = placed && idle(run, placed);
  const gone = !!placed && !nothing && replaced(run, placed);
  // One that does harm says so at once. One that did none until now says so when it's in the way.
  const refused = placed && !nothing && !gone && (fix.harm ?? refusal(ticket, run, placed));
  const redo = placed && (fix.again || nothing || gone);
  // Where there's nothing to undo at work, the button only takes the story back.
  const back = fix.forGood || fix.undo.startsWith('Nothing to undo');
  const undo = back ? 'Go back to before this' : 'Undo';
  const isNext = next?.move === 'fix' && next.fix === fix.id;
  const mustGo = next?.move === 'undo' && next.entry === placed?.entry;
  const [open, setOpen] = useState(false);
  const shown = open || isNext || !!refused;
  // What's done in a window has a button. What's done with a command is typed.
  const byHand = typing && fix.actions.some((action) => action.do === 'run');
  const near = nearly(ticket, run);
  const typed = near?.fix === fix ? near.done : 0;

  return (
    <li className={styles.card}>
      <h4>
        <button type="button" aria-expanded={shown} onClick={() => setOpen(!shown)}>
          <span className={styles.toggle} aria-hidden="true">
            {shown ? '–' : '+'}
          </span>
          {fix.label}
          {placed && (
            <span className={styles.placed}>
              {nothing
                ? 'Done, and it changed nothing'
                : gone
                  ? 'Replaced by a later change'
                  : !fix.again || placed === run.fixes.at(-1)
                    ? 'Done'
                    : 'Done, before your last change'}
            </span>
          )}
        </button>
      </h4>
      {shown && (
        <div className={styles.inside}>
          <ul className={styles.commands}>
            {fix.actions.map((action, i) =>
              byHand && action.do === 'run' ? (
                <ToType key={JSON.stringify(action)} action={action} done={i < typed} />
              ) : (
                <Does
                  key={JSON.stringify(action)}
                  action={action}
                  {...(byHand && !placed && { button: true })}
                />
              ),
            )}
          </ul>
          <dl>
            <div>
              <dt>What else it affects</dt>
              <dd>{fix.risk}</dd>
            </div>
            <div>
              <dt>How to undo it</dt>
              <dd>{fix.undo}</dd>
            </div>
          </dl>
          {refused && (
            <p>
              <b>This can’t stay.</b> {refused}
            </p>
          )}
          <div className={parts.row}>
            {!byHand && (!placed || redo) && (
              <button
                type="button"
                className={isNext ? parts.mainButton : parts.button}
                aria-label={`${placed ? 'Do it again' : 'Do it'}: ${fix.label}`}
                onClick={() => {
                  setOpen(false);
                  send({ do: 'fix', fix: fix.id }, 'output');
                }}
              >
                {placed ? 'Do it again' : 'Do it'}
                <Cost actions={fix.actions} />
              </button>
            )}
            {placed && !gone && (
              <button
                type="button"
                className={mustGo ? parts.mainButton : parts.button}
                aria-label={`${undo}: ${fix.label}`}
                onClick={() => send({ do: 'undo', entry: placed.entry }, 'reply')}
              >
                {undo}
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/** A command that's left to the learner: less is said about it from one round to the next. */
function ToType({ action, done }: { action: Extract<Action, { do: 'run' }>; done: boolean }) {
  const { run } = usePlaying();
  const command = commandFor(action.command);
  if (run.round === 'solo' || !command) return <li>Type it in the console.</li>;
  if (done) return <li className={parts.quiet}>That part is done.</li>;
  return (
    <li>
      <span>{run.world.machines?.[action.on]?.label}: type this command yourself</span>
      <code>{command.name}</code>
      {run.round === 'guided' && (
        <>
          <p>{command.summary}. An example, for something else:</p>
          <code>
            <Command>{command.example}</Command>
          </code>
        </>
      )}
    </li>
  );
}

/** The exact command or control a fix uses. `button` does this part of it by itself. */
function Does({ action, button }: { action: Action; button?: boolean }) {
  const { run, send } = usePlaying();
  const done = run.fixes.some(({ actions }) => actions.some((each) => same(each, action)));
  if (action.do === 'run') {
    return (
      <li>
        <span>{run.world.machines?.[action.on]?.label}</span>
        <code>
          <Command>{action.command}</Command>
        </code>
      </li>
    );
  }
  if (action.do === 'look') return null;
  const { where, does } = inWords(run.world, action);
  return (
    <li>
      <span>{where}</span>
      {does}
      {button && done && <p className={parts.quiet}>That part is done.</p>}
      {button && !done && (
        <button
          type="button"
          className={parts.button}
          aria-label={`Do this part: ${does}`}
          onClick={() => send({ do: 'act', action, typed: true }, 'output')}
        >
          Do this part
        </button>
      )}
    </li>
  );
}
