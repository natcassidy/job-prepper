import type { Ticket } from '../../engine/contract';

// Every whole ticket at once. Only tests want that: the app loads each one when it's needed.
const files = import.meta.glob<{ ticket: Ticket }>(['../*.ts', '!../index.ts', '!../*.test.ts'], {
  eager: true,
});

export const tickets: Ticket[] = Object.values(files)
  .map((file) => file.ticket)
  .sort((a, b) => a.number - b.number);
