import type { Ticket } from '../engine/contract';

// Each ticket is one file here, so adding one never means editing a shared list.
const files = import.meta.glob<{ ticket: Ticket }>(['./*.ts', '!./index.ts', '!**/*.test.ts'], {
  eager: true,
});

export const tickets: Ticket[] = Object.values(files)
  .map((file) => file.ticket)
  .sort((a, b) => a.number - b.number);

export function ticketById(id: string): Ticket | undefined {
  return tickets.find((ticket) => ticket.id === id);
}
