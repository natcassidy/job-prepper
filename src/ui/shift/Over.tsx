import { type RefObject, useEffect, useRef, useState } from 'react';
import type { Ticket } from '../../engine/contract';
import {
  dueBy,
  type Judged,
  judge,
  minute,
  type Shift,
  type Span,
  stuckOf,
  type Weighed,
} from '../../engine/shift';
import { finishShift, keepShift } from '../../progress/store';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { store } from '../progress';
import { long } from '../ticket/minutes';
import form from '../ticket/ticket.module.css';
import type { Known } from './Shift';
import styles from './Shift.module.css';

/**
 * The end of a shift: the order they chose and who waited. They say what they'd do differently, and
 * only then see how it looks to us. Nothing is counted, and an order that differs from ours can be fine.
 */
export function Over({ shift, calls }: { shift: Shift; calls: Known[] }) {
  const find = (id: string) => calls.find(({ ticket }) => ticket.id === id)?.ticket as Ticket;
  const judged = judge(shift, (call) => stuckOf(find(call.ticket), call));
  const ours = useRef<HTMLHeadingElement>(null);
  const [asked, setAsked] = useState(false);
  // Only when they've just asked for it, and not when they come back to the page.
  useEffect(() => {
    if (asked) ours.current?.focus();
  }, [asked]);
  const save = (more: Partial<Shift>) => store.update(keepShift({ ...shift, ...more }));

  return (
    <Page title="The shift is over">
      <p className={parts.reading}>
        All three are closed, {long(minute(shift))} after the first call. This is how it went.
      </p>
      <Timeline shift={shift} order={judged.order} find={find} />

      <form
        className={`${form.form} ${styles.words}`}
        onSubmit={(event) => {
          event.preventDefault();
          save({ compared: true });
          setAsked(true);
        }}
      >
        <div className={form.field}>
          <label htmlFor="differently">
            Why did you take them in that order, and what would you do differently?
          </label>
          <textarea
            id="differently"
            rows={3}
            value={shift.words}
            onChange={({ target }) => save({ words: target.value })}
          />
        </div>
        {!shift.compared && (
          <div>
            <button type="submit" className={parts.mainButton} disabled={!shift.words.trim()}>
              Save and compare
            </button>
          </div>
        )}
      </form>

      {shift.compared && (
        <>
          <OurView judged={judged} find={find} heading={ours} />
          <button
            type="button"
            className={parts.mainButton}
            onClick={() => {
              const order = judged.order.map(({ call: { ticket, cause } }) => ({ ticket, cause }));
              store.update(finishShift(order));
              window.location.hash = '#today';
            }}
          >
            Finish the shift
          </button>
        </>
      )}
    </Page>
  );
}

type Find = (id: string) => Ticket;

const listed = (names: string[]) => new Intl.ListFormat('en-GB').format(names);

/** One row for each call, in the order they were taken. Each says in words what its bar shows. */
function Timeline({ shift, order, find }: { shift: Shift; order: Weighed[]; find: Find }) {
  const all = Math.max(1, minute(shift));
  const at = (minutes: number) => `${(minutes / all) * 100}%`;
  const bar = ({ from, to }: Pick<Span, 'from' | 'to'>) => ({
    insetInlineStart: at(from),
    width: at(to - from),
  });

  return (
    <figure className={styles.timeline}>
      <ol>
        {order.map((each) => {
          const { call } = each;
          const due = dueBy(each.stuck);
          const ticket = find(call.ticket);
          const spans = shift.spans.filter((span) => span.ticket === call.ticket);
          return (
            <li key={ticket.id}>
              <h2>
                {ticket.caller.name}: {ticket.title}
              </h2>
              <p>{story(each)}</p>
              <div className={styles.track} aria-hidden="true">
                {call.going !== undefined && call.going < all && (
                  <span className={styles.works} style={bar({ from: call.going, to: all })} />
                )}
                {spans.map((span) => (
                  <span key={span.from} className={styles.on} style={bar(span)} />
                ))}
                {due !== undefined && due <= all && (
                  <span className={styles.due} style={{ insetInlineStart: at(due) }} />
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className={styles.scale} aria-hidden="true">
        <span>First call</span>
        <span>{long(all)}</span>
      </div>
      <figcaption aria-hidden="true">
        <span className={styles.key}>
          <span className={styles.wait} /> Waiting
        </span>
        <span className={styles.key}>
          <span className={styles.on} /> You were on it
        </span>
        <span className={styles.key}>
          <span className={styles.works} /> People could work
        </span>
        {order.some(({ stuck }) => (dueBy(stuck) ?? all + 1) <= all) && (
          <span className={styles.key}>
            <span className={styles.due} /> When they needed it
          </span>
        )}
      </figcaption>
    </figure>
  );
}

function story({ call: { began, going, left }, stuck }: Weighed): string {
  if (began === undefined || going === undefined) return 'You left this one out.';
  const turned =
    began === 0 ? 'You took this one first.' : `You turned to this one after ${long(began)}.`;
  if (left === undefined) {
    const spare = (dueBy(stuck) ?? going) - going;
    const late = spare < 0 ? `, ${long(-spare)} after it was needed` : spare > 0 ? ', in time' : '';
    return `${turned} People could work again after ${long(going)}${late}.`;
  }
  const start =
    left < 0
      ? `The class started ${long(-left)} late.`
      : `The class could start${left > 0 ? `, with ${long(left)} to spare` : ' on time'}.`;
  return `${turned} ${start}`;
}

/** The same three calls, by how many people were stuck and how soon that mattered. */
function OurView(props: {
  judged: Judged;
  find: Find;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const { judged, find, heading } = props;
  const { order, ours, waited, late, either } = judged;
  const name = ({ call }: Weighed) => find(call.ticket).caller.name;
  const same = ours.every((each, i) => each.call === order[i]?.call);
  // The same minutes can have kept two callers waiting. That's one thing to say, not two.
  const alike = (one: Judged['waited'][number]) =>
    waited.filter(({ than, minutes }) => than === one.than && minutes === one.minutes);
  const stretches = waited.map(alike).filter(([first], i) => first === waited[i]);

  return (
    <section aria-labelledby="ours" className={styles.ours}>
      <h2 id="ours" ref={heading} tabIndex={-1}>
        How it looks to us
      </h2>
      <p>By how many people were stuck, and how soon that mattered:</p>
      <ol>
        {ours.map((each) => (
          <li key={each.call.ticket}>
            <b>{name(each)}.</b> {each.stuck.says}
            {find(each.call.ticket).clock &&
              ' Getting a class going takes a few minutes. The cause can wait until after.'}
          </li>
        ))}
      </ol>
      {either.map(([a, b]) => (
        <p key={a.call.ticket}>
          {name(a)} and {name(b)} could go either way.
        </p>
      ))}
      {stretches.map((stretch) => {
        const [first] = stretch;
        if (!first) return null;
        const asks = stretch.flatMap(({ sooner }) => {
          const { shift, questions } = find(sooner.call.ticket);
          return questions.filter(({ id }) => id === shift.asks);
        });
        return (
          <p key={first.than.call.ticket + first.minutes}>
            While people were still waiting for {listed(stretch.map(({ sooner }) => name(sooner)))},
            you spent {long(first.minutes)} on {name(first.than)}’s call. That was less pressing.
            {asks[0] && ` You can find that out early, by asking “${asks[0].text}”`}
          </p>
        );
      })}
      {late.length > 0 ? (
        <p>
          {late
            .map(({ each, minutes }) => `${name(each)} needed it ${long(minutes)} sooner. `)
            .join('')}
          {waited.length === 0 && 'The order wasn’t the trouble. '}
          You can leave a call half done when another one’s time gets short, and come back to it.
        </p>
      ) : (
        waited.length === 0 && (
          <p>
            {same ? 'That’s the order you took them in' : 'You took them in another order'}, and
            nobody ran out of time.
          </p>
        )
      )}
      <p className={parts.quiet}>
        There isn’t always one right order. If you had a reason we haven’t thought of, it may be the
        better one.
      </p>
    </section>
  );
}
