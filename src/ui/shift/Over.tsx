import type { Ticket } from '../../engine/contract';
import {
  type Judged,
  judge,
  minute,
  type Shift,
  type Span,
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
  const judged = judge(shift, ({ ticket, cause }) => {
    const found = find(ticket).causes.find(({ id }) => id === cause);
    return found?.stuck ?? { says: '', many: 'one', by: 0 };
  });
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
          <OurView judged={judged} find={find} />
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
        {order.map(({ call }) => {
          const ticket = find(call.ticket);
          const spans = shift.spans.filter((span) => span.ticket === call.ticket);
          return (
            <li key={ticket.id}>
              <h2>
                {ticket.caller.name}: {ticket.title}
              </h2>
              <p>{story(call)}</p>
              <div className={styles.track} aria-hidden="true">
                {call.going !== undefined && call.going < all && (
                  <span className={styles.works} style={bar({ from: call.going, to: all })} />
                )}
                {spans.map((span) => (
                  <span key={span.from} className={styles.on} style={bar(span)} />
                ))}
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
      </figcaption>
    </figure>
  );
}

function story({ began, going, left }: Weighed['call']): string {
  if (began === undefined || going === undefined) return 'You left this one out.';
  const turned =
    began === 0 ? 'You took this one first.' : `You turned to this one after ${long(began)}.`;
  if (left === undefined) return `${turned} People could work again after ${long(going)}.`;
  const start =
    left < 0
      ? `The class started ${long(-left)} late.`
      : `The class could start${left > 0 ? `, with ${long(left)} to spare` : ' on time'}.`;
  return `${turned} ${start}`;
}

/** The same three calls, by how many people were stuck and how soon that mattered. */
function OurView({ judged, find }: { judged: Judged; find: Find }) {
  const { order, ours, waited, either } = judged;
  const name = ({ call }: Weighed) => find(call.ticket).caller.name;
  const same = ours.every((each, i) => each.call === order[i]?.call);

  return (
    <section aria-labelledby="ours" className={styles.ours}>
      <h2 id="ours">How it looks to us</h2>
      <p>By how many people were stuck, and how soon that mattered:</p>
      <ol>
        {ours.map((each) => (
          <li key={each.call.ticket}>
            <b>{name(each)}.</b> {each.stuck.says}
            {find(each.call.ticket).clock &&
              ' Getting the class going takes a minute or so. The cause can wait until after.'}
          </li>
        ))}
      </ol>
      {either.map(([a, b]) => (
        <p key={a.call.ticket}>
          {name(a)} and {name(b)} could go either way.
        </p>
      ))}
      {ours.map((sooner) => {
        const before = waited.filter((each) => each.sooner === sooner);
        if (before.length === 0) return null;
        const { shift, questions } = find(sooner.call.ticket);
        const ask = questions.find(({ id }) => id === shift.asks)?.text;
        const spent = before.map(({ than, minutes }) => `${long(minutes)} on ${name(than)}’s call`);
        return (
          <p key={sooner.call.ticket}>
            Before you turned to {name(sooner)}, you spent {spent.join(' and ')}. That
            {before.length > 1 ? ' was all' : ' was'} less pressing.
            {ask && ` You can find that out early, by asking “${ask}”`}
          </p>
        );
      })}
      {waited.length === 0 && (
        <p>
          {same
            ? 'That’s the order you took them in.'
            : 'You took them in another order, and nobody lost much by it.'}
        </p>
      )}
      <p className={parts.quiet}>
        There isn’t always one right order. If you had a reason we haven’t thought of, it may be the
        better one.
      </p>
    </section>
  );
}
