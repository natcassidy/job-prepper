import type { Step, Ticket } from '../../engine/contract';
import { type Part, partOf } from '../../world/classroom';

/** The step of the chain that a part of the room belongs to. */
export function stepWith(ticket: Ticket, part: Part): Step | undefined {
  return ticket.steps.find((step) => step.checks.some((check) => partOf(check.action) === part));
}

/** Every part that a step's checks are about. */
export function partsOf(ticket: Ticket, step: string): Part[] {
  const checks = ticket.steps.find((each) => each.id === step)?.checks ?? [];
  return checks.flatMap((check) => partOf(check.action) ?? []);
}

/** The part to start with on a step: the one its first check is about. */
export function firstPart(ticket: Ticket, step: string): Part | undefined {
  return partsOf(ticket, step)[0];
}
