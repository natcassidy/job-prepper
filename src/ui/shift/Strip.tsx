import { minute, ring } from '../../engine/shift';
import parts from '../parts/parts.module.css';
import { useProgress } from '../progress';
import { long } from '../ticket/minutes';
import { useTickets } from '../tickets';
import styles from './Shift.module.css';
import { sayState } from './words';

/** Above a call that's being worked on: how far into the shift it is, and who else is waiting. */
export function Strip({ here }: { here: string }) {
  const { shift } = useProgress().saved;
  const tickets = useTickets();
  if (!shift) return null;
  const others = shift.calls.flatMap((call) => {
    const ticket = tickets.find(({ id }) => id === call.ticket);
    return ticket && call.ticket !== here ? [{ call, ticket }] : [];
  });
  const calling = others.flatMap(({ call, ticket }) => {
    const rang = ring(ticket, shift, call);
    return rang ? [{ ticket, says: rang.says }] : [];
  });

  return (
    <section className={styles.strip} aria-label="Your other calls">
      <p>
        <b>{sayMinute(minute(shift))}</b> <a href="#shift">All three calls</a>
      </p>
      <ul>
        {others.map(({ call, ticket }) => (
          <li key={ticket.id}>
            {call.run ? (
              <a href={`#shift/${ticket.id}`}>{ticket.caller.name}</a>
            ) : (
              ticket.caller.name
            )}
            <span className={parts.quiet}>{sayState(ticket, call)}</span>
          </li>
        ))}
      </ul>
      <div role="status">
        {calling.map(({ ticket, says }) => (
          <p key={ticket.id}>
            {ticket.caller.name} tried again: “{says}”
          </p>
        ))}
      </div>
    </section>
  );
}

export function sayMinute(minutes: number): string {
  if (minutes === 0) return 'The shift has just begun.';
  const said = long(minutes);
  return `${said[0]?.toUpperCase()}${said.slice(1)} in.`;
}
