import type { Ticket, TicketCard } from '../engine/contract';
import { causeOf, checkOf, commandsUsed, type Run } from '../engine/run';
import { type Skill, skills } from '../engine/skills';
import { findTerms, type Term, terms } from '../terms';
import type { Command } from '../world/command';
import { commandFor } from '../world/console';
import { type Status, standing } from './schedule';
import type { Finished } from './store';

/**
 * What the Notebook holds, worked out from the runs. It only ever says what the learner has met, so
 * nothing here can hint at a fault, or at what a ticket they haven't started is about.
 */
type Progress = { current: Record<string, Run>; runs: Finished[] };

export interface SkillLine {
  skill: Skill;
  status: Status;
  tickets: TicketCard[]; // the ones they've done that practise it
}

/** Each skill some ticket practises. It's only as good as the weakest ticket they've started. */
export function skillLines(tickets: TicketCard[], runs: Finished[]): SkillLine[] {
  const all = tickets.map((ticket) => standing(ticket, runs));
  return skills.flatMap((skill) => {
    const teaching = all.filter(({ ticket }) => ticket.skills.includes(skill));
    if (teaching.length === 0) return [];
    const begun = teaching.filter(({ status }) => status !== 'Not started');
    const has = (status: Status) => begun.some((each) => each.status === status);
    const lowest: Status[] = ['Under way', 'Done with help', 'Done alone'];
    const status = lowest.find(has) ?? 'Not started';
    return [{ skill, status, tickets: begun.map(({ ticket }) => ticket) }];
  });
}

/** Skills on the list that no ticket practises yet. */
export function withoutTicket(tickets: TicketCard[]): Skill[] {
  return skills.filter((skill) => !tickets.some((ticket) => ticket.skills.includes(skill)));
}

export interface CommandLine {
  command: Command;
  used: { line: string; tickets: Ticket[] }[]; // as they ran it, and where
}

/** Every command they've run, by name. */
export function commandLines(tickets: Ticket[], saved: Progress): CommandLine[] {
  const found = new Map<Command, Map<string, Set<Ticket>>>();
  const note = (id: string, lines: string[]) => {
    const ticket = tickets.find((each) => each.id === id);
    if (!ticket) return;
    for (const line of lines) {
      const command = commandFor(line);
      if (!command || command.name === 'help') continue;
      const mine = found.get(command) ?? new Map<string, Set<Ticket>>();
      mine.set(line, (mine.get(line) ?? new Set()).add(ticket));
      found.set(command, mine);
    }
  };
  for (const run of saved.runs) {
    const ticket = tickets.find((each) => each.id === run.ticket);
    note(run.ticket, run.commands ?? (ticket ? example(ticket, run.cause) : []));
  }
  for (const run of Object.values(saved.current)) note(run.ticket, commandsUsed(run));

  return [...found]
    .map(([command, lines]) => ({
      command,
      used: [...lines].map(([line, where]) => ({ line, tickets: [...where] })),
    }))
    .sort((a, b) => a.command.name.localeCompare(b.command.name));
}

/** The commands of a cause's worked example, for runs saved before the app kept its own list. */
function example(ticket: Ticket, id: string): string[] {
  if (!ticket.causes.some((cause) => cause.id === id)) return [];
  const { path, solvedBy } = causeOf(ticket, id);
  const checks = path.flatMap((move) => ('check' in move ? [checkOf(ticket, move.check)] : []));
  const fixes = ticket.fixes.filter((fix) => solvedBy[0]?.includes(fix.id));
  return [
    ...checks.map(({ action }) => action),
    ...fixes.flatMap(({ actions }) => actions),
  ].flatMap((action) => (action.do === 'run' ? [action.command] : []));
}

/** Every term in what they've read so far: the steps, what they found out, and the model answer. */
export function termsMet(tickets: Ticket[], saved: Progress): Term[] {
  const met = new Set<Term>();
  const read = (text: string) => {
    for (const part of findTerms(text)) if (typeof part !== 'string') met.add(part.term);
  };
  const causes = [...saved.runs, ...Object.values(saved.current)];
  for (const ticket of tickets) {
    const mine = causes.filter((run) => run.ticket === ticket.id);
    if (mine.length === 0) continue;
    for (const { term, about } of ticket.steps) read(`${term}. ${about}`);
    const learned = (id: string) => {
      const found = ticket.facts.find((each) => each.id === id);
      if (found) read(`${found.note}. ${found.means}`);
    };
    for (const run of mine) {
      if ('notes' in run) {
        for (const { fact } of run.notes) learned(fact);
      } else if (ticket.causes.some((cause) => cause.id === run.cause)) {
        const { path, provenBy, writeUp } = causeOf(ticket, run.cause);
        for (const move of path) if ('check' in move) read(checkOf(ticket, move.check).why);
        for (const id of provenBy[0] ?? []) learned(id);
        for (const part of [writeUp.cause, writeUp.fix, writeUp.prevent]) read(part);
      }
    }
  }
  return terms.filter((term) => met.has(term)).sort((a, b) => a.name.localeCompare(b.name));
}

/** True when every word of a search is somewhere in the text. An empty search finds everything. */
export function finds(search: string, ...texts: (string | undefined)[]): boolean {
  const plain = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const all = plain(texts.join(' '));
  return plain(search)
    .split(/\s+/)
    .every((word) => all.includes(word));
}
