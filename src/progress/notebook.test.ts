import { describe, expect, it } from 'vitest';
import type { Round } from '../engine/contract';
import { opening, play, start } from '../engine/run';
import { notCovered, skills } from '../engine/skills';
import { tickets } from '../tickets/shared/all';
import { ticket } from '../tickets/site-wont-open';
import { commandLines, finds, skillLines, termsMet, withoutTicket } from './notebook';
import type { Finished } from './store';

const done = (cause: string, round: Round, more: Partial<Finished> = {}): Finished => ({
  ticket: ticket.id,
  cause,
  round,
  at: '2026-03-09T13:00:00.000Z',
  helped: false,
  wrong: 0,
  ...more,
});
const nothing = { current: {}, runs: [] };
const line = 'Resolve-DnsName lms.centre.test';
const guided = done('old-record', 'guided', { commands: [line] });

describe('skills', () => {
  const statusOf = (skill: string, runs: Finished[]) =>
    skillLines(tickets, runs).find((each) => each.skill === skill)?.status;

  it('take the lowest status of the tickets that have been started', () => {
    expect(statusOf('DNS', [])).toBe('Not started');
    expect(statusOf('DNS', [guided])).toBe('Done with help');
    const alone = [guided, done('public-dns', 'solo')];
    expect(statusOf('DNS', alone)).toBe('Done alone');
    // Another ticket for the same skill, only just started, brings it back down.
    const more = [ticket, { ...ticket, id: 'more' }];
    const both = [...alone, done('old-record', 'guided', { ticket: 'more' })];
    expect(skillLines(more, alone)[0]?.status).toBe('Done alone');
    expect(skillLines(more, both)[0]?.status).toBe('Done with help');
  });

  it('name only the tickets the learner has done', () => {
    expect(skillLines(tickets, []).flatMap((each) => each.tickets)).toEqual([]);
    const [first] = skillLines(tickets, [guided]).filter((each) => each.tickets.length > 0);
    expect(first?.tickets).toEqual([ticket]);
  });

  it('are honest about what no ticket covers', () => {
    const covered = skillLines(tickets, []).map(({ skill }) => skill);
    expect([...covered, ...withoutTicket(tickets)].sort()).toEqual([...skills].sort());
    expect(notCovered).toContain('SQL');
  });
});

describe('commands', () => {
  it('list what was run, once each, with where', () => {
    const runs = [guided, guided, done('old-record', 'solo', { commands: ['nslookup x', line] })];
    expect(commandLines(tickets, { ...nothing, runs })).toEqual([
      expect.objectContaining({ used: [{ line: 'nslookup x', tickets: [ticket] }] }),
      expect.objectContaining({ used: [{ line, tickets: [ticket] }] }),
    ]);
  });

  it('count an unfinished run too', () => {
    const run = play(ticket, start(ticket, 'old-record', 'guided'), {
      do: 'act',
      action: { do: 'run', on: 'caller', command: line },
    });
    const [only] = commandLines(tickets, { runs: [], current: { [ticket.id]: run } });
    expect(only?.used).toEqual([{ line, tickets: [ticket] }]);
  });

  it('come from the worked example for runs saved before they were kept', () => {
    const { commands: _, ...old } = guided;
    const found = commandLines(tickets, { ...nothing, runs: [old] });
    expect(found.map(({ command }) => command.name)).toContain('Resolve-DnsName');
  });
});

describe('terms', () => {
  it('are only the ones that have come up', () => {
    expect(termsMet(tickets, nothing)).toEqual([]);
    const met = termsMet(tickets, { ...nothing, runs: [guided] }).map(({ name }) => name);
    expect(met).toContain('DNS server');
    expect(met).not.toContain('VPN');
  });

  it('survive a run whose ticket or cause is no longer here', () => {
    const runs = [done('gone', 'guided'), done('gone', 'solo', { ticket: 'gone' })];
    expect(() => termsMet(tickets, { ...nothing, runs })).not.toThrow();
    expect(commandLines(tickets, { ...nothing, runs })).toEqual([]);
  });
});

describe('search', () => {
  it('finds every word, in any order and any case', () => {
    expect(finds('', 'anything')).toBe(true);
    expect(finds('  server DNS ', 'The DNS server')).toBe(true);
    expect(finds('dns printer', 'The DNS server')).toBe(false);
    expect(finds("can't", 'I can’t get in')).toBe(true);
    expect(finds('here', undefined, 'over', 'here')).toBe(true);
  });
});

// Hearing the first round's words the fourth time would give the fault away.
it.each(tickets)('a review opens with words that fit every fault: $title', (each) => {
  const said = each.causes.map(({ id }) => opening(each, start(each, id, 'solo', true)));
  expect(new Set(said).size).toBe(1);
  expect(each.causes.some(({ says }) => says === said[0])).toBe(false);
});
