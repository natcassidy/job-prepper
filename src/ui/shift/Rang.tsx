import type { Ticket } from '../../engine/contract';
import type { Entry } from '../../engine/run';
import { minute, ring, took } from '../../engine/shift';
import { useProgress } from '../progress';
import { useTickets } from '../tickets';

/** Under a result: who tried again while it was being done. The box about the others may be out of sight. */
export function Rang({ here, entry }: { here: Ticket; entry: Entry }) {
  const { shift } = useProgress().saved;
  const tickets = useTickets();
  const log = shift?.calls.find(({ ticket }) => ticket === here.id)?.run?.log;
  // Only under the latest thing. An older result has nothing to do with who's calling now.
  if (!shift || log?.at(-1) !== entry) return null;
  const now = minute(shift);
  const before = now - took(here, entry);
  return shift.calls.map((call) => {
    const ticket = tickets.find(({ id }) => id === call.ticket);
    const rang = ticket && call.ticket !== here.id && ring(ticket, shift, call);
    if (!rang || rang.at <= before) return null;
    return (
      <p key={call.ticket}>
        <b>Meanwhile, {ticket.caller.name}:</b> “{rang.says}”
      </p>
    );
  });
}
