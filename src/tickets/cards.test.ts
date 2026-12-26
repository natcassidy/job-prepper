import { expect, it } from 'vitest';
import type { TicketCard } from '../engine/contract';
import { tickets } from './shared/all';

// Today only needs these. If this fails, a ticket has changed since: run `npm run cards`.
it('the cards say what the tickets say', async () => {
  const cards = tickets.map(
    ({ id, number, title, group, skills, caller, causes, lab, shift }): TicketCard => ({
      ...{ id, number, title, group, skills, caller },
      causes: causes.map((cause) => ({ id: cause.id, round: cause.round })),
      shift: { place: shift.place },
      ...(lab && { lab: { title: lab.title, minutes: lab.minutes } }),
    }),
  );
  await expect(`${JSON.stringify(cards, null, 2)}\n`).toMatchFileSnapshot('./shared/cards.json');
});
