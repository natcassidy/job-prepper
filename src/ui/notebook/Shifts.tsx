import type { PastShift } from '../../progress/store';
import parts from '../parts/parts.module.css';
import { useTickets } from '../tickets';
import styles from './Notebook.module.css';

const day = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long' });

/** Past shifts: who came first, and what the learner made of it afterwards. */
export function Shifts({ shifts }: { shifts: PastShift[] }) {
  const tickets = useTickets();
  return shifts.map(({ at, order, words }) => (
    <article key={at} className={parts.card}>
      <h3>{day.format(new Date(at))}</h3>
      <dl>
        <dt>In this order</dt>
        <dd>
          <ol className={styles.order}>
            {order.map(({ ticket: id }) => {
              const ticket = tickets.find((each) => each.id === id);
              return (
                <li key={id}>
                  {ticket
                    ? `${ticket.caller.name}: ${ticket.title}`
                    : 'A ticket that’s no longer here'}
                </li>
              );
            })}
          </ol>
        </dd>
        <dt>Why, and what you’d do differently</dt>
        <dd>{words}</dd>
      </dl>
    </article>
  ));
}
