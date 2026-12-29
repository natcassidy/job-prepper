import { describe, expect, it } from 'vitest';
import { ticket as database } from '../tickets/login-error';
import { ticket } from '../tickets/site-wont-open';
import { next } from './moves';
import { attend } from './read';
import {
  catchUp,
  checkOf,
  type Event,
  fits,
  fromCaller,
  goals,
  helped,
  known,
  type Reply,
  type Run,
  same,
  start,
  stepState,
} from './run';

/** Plays a list of events, and returns the run and the last reply. */
function doing(run: Run, ...events: Event[]): Run {
  return events.reduce((each, event) => attend(ticket, each, event), run);
}
const reply = (run: Run): Reply | undefined => run.log.at(-1)?.reply;
const check = (id: string): Event => ({ do: 'act', action: checkOf(ticket, id).action });
const type = (command: string, on = 'caller'): Event => ({
  do: 'act',
  action: { do: 'run', on, command },
  typed: true,
});
const prove: Event[] = ticket.goal.map(({ action }) => ({ do: 'act', action }));

const guided = start(ticket, 'old-record', 'guided');
const found = doing(guided, check('lookup'), check('server-list'), check('ask-server'));
const named = doing(found, {
  do: 'name',
  cause: 'old-record',
  proof: ['sent-to-old', 'server-old'],
});

/** What's in the notes after some events, besides what the caller said. */
const learned = (...events: Event[]) => known(doing(guided, ...events)).slice(guided.notes.length);

describe('checks and notes', () => {
  it('works a fact out from two others, once both are known', () => {
    expect(learned(check('lookup'))).toEqual(['answer-old']);
    expect(learned(check('lookup'), check('server-list'))).toEqual([
      'answer-old',
      'moved',
      'sent-to-old',
    ]);
  });

  it('doesn’t add what it saw before a change to what it sees after it', () => {
    const at = (id: string): Event => ({ do: 'act', action: checkOf(database, id).action });
    const events: Event[] = [
      at('port-from-site'),
      at('db-service'),
      { do: 'name', cause: 'service-off', proof: ['service-stopped'] },
      { do: 'fix', fix: 'start-service' },
      at('port-on-db'),
    ];
    const run = events.reduce(
      (each, event) => attend(database, each, event),
      start(database, 'service-off', 'hints'),
    );
    // It failed from one end before the fix, and passed at the other end after it. That says nothing
    // about what's in between.
    expect(known(run)).toEqual(expect.arrayContaining(['site-blocked', 'local-works']));
    expect(known(run)).not.toContain('stopped-between');
  });

  it('teaches the same fact from a different command', () => {
    expect(learned(type('ping lms.centre.test'))).toEqual(['answer-old']);
  });

  it('starts with what the caller said, and nothing that has to be looked up', () => {
    expect(guided.log).toEqual([]);
    expect(guided.notes).toEqual(
      ['everyone', 'since-friday', 'timed-out'].map((fact) => ({ fact, entry: fromCaller })),
    );
  });

  it('gives a run from before that the same notes, and keeps its place', () => {
    const asked: Event = { do: 'ask', question: 'who' };
    const old = {
      ...doing(guided, asked, check('lookup')),
      notes: [{ fact: 'everyone', entry: 0 }],
    };
    expect(fits(ticket, old)).toBe(false);
    const now = catchUp(ticket, { ...old, elsewhere: 4 });
    expect(now?.log.map(({ event }) => event.do)).toEqual(['ask', 'act', 'read']);
    expect(now?.notes).toEqual([...guided.notes, { fact: 'answer-old', entry: 1 }]);
    expect(now?.elsewhere).toBe(4);
  });

  it('keeps each note once, tied to the output it came from', () => {
    const twice = doing(guided, check('server-list'), check('lookup'), check('lookup'));
    expect(twice.notes.slice(guided.notes.length).map(({ entry }) => entry)).toEqual([0, 2, 2]);
  });
});

describe('marking a step', () => {
  it('asks for evidence, and doesn’t say which check would give it', () => {
    const run = doing(guided, { do: 'mark', step: 'network', as: 'working' });
    expect(reply(run)).toEqual({ is: 'no-evidence' });
    expect(run.marks).toEqual({});
  });

  it('says so when a note disagrees', () => {
    const run = doing(found, { do: 'mark', step: 'dns', as: 'working' });
    expect(reply(run)).toEqual({ is: 'no-evidence', against: 'sent-to-old' });
  });

  it('is allowed without evidence on your own, and remembered', () => {
    const run = doing(start(ticket, 'outside-dns', 'solo'), {
      do: 'mark',
      step: 'network',
      as: 'broken',
    });
    expect(reply(run)).toEqual({ is: 'marked', backed: false });
    expect(run.marks).toEqual({ network: 'broken' });
  });

  it('can be taken back', () => {
    const run = doing(found, { do: 'mark', step: 'dns', as: 'broken' });
    expect(doing(run, { do: 'mark', step: 'dns', as: null }).marks).toEqual({});
  });
});

describe('naming the cause', () => {
  it('gives the reason a wrong one doesn’t fit, and the notes that say so', () => {
    const run = doing(found, { do: 'name', cause: 'stale-own-entry', proof: ['server-old'] });
    expect(reply(run)).toMatchObject({ is: 'wrong', facts: ['everyone', 'server-old'] });
    expect(run.named).toBeNull();
  });

  it('says where to look when the notes don’t rule a wrong one out, and not what’s there', () => {
    const run = doing(guided, {
      do: 'name',
      cause: 'site-down',
      proof: ['everyone'],
    });
    expect(reply(run)).toMatchObject({ is: 'wrong', facts: [], try: 'new-address' });
  });

  it('asks for proof when the evidence is thin', () => {
    const run = doing(found, { do: 'name', cause: 'old-record', proof: ['server-old'] });
    expect(reply(run)).toMatchObject({ is: 'thin', doubt: expect.stringContaining('wrong one') });
    expect(run.named).toBeNull();
  });

  it('takes any notes that prove it: a combined note, its parts, or another set', () => {
    for (const proof of [
      ['sent-to-old', 'server-old'],
      ['moved', 'server-old'],
      ['answer-old', 'moved', 'server-old'],
    ]) {
      expect(reply(doing(found, { do: 'name', cause: 'old-record', proof }))?.is).toBe('named');
    }
  });

  it('gives nothing away without evidence, or with everything ticked', () => {
    for (const proof of [[], ['not-a-note'], [...known(found), 'a']]) {
      const run = doing(found, { do: 'name', cause: 'site-down', proof });
      expect(run.named).toBeNull();
    }
    const all: Event = { do: 'name', cause: 'site-down', proof: known(found) };
    expect(reply(doing(found, all))?.is).toBe('no-proof');
  });

  it('unlocks fixes, and nothing else does', () => {
    expect(reply(doing(found, { do: 'fix', fix: 'update-record' }))?.is).toBe('locked');
    expect(reply(doing(named, { do: 'fix', fix: 'update-record' }))?.is).toBe('fixed');
  });
});

describe('fixing and closing', () => {
  const half = doing(named, { do: 'fix', fix: 'update-record' });
  const both = doing(half, { do: 'fix', fix: 'clear-saved' });

  it('keeps the surprise: the first fix isn’t enough for the caller', () => {
    expect(goals(ticket, half)).toEqual(['not run', 'not run']);
    expect(goals(ticket, doing(half, ...prove))).toEqual(['failing', 'passing']);
    expect(next(ticket, doing(half, ...prove))).toEqual({ move: 'fix', fix: 'clear-saved' });
  });

  it('closes only after the failed check is run again', () => {
    expect(reply(doing(both, { do: 'close' }))?.is).toBe('not-proven');
    const closed = doing(both, ...prove, { do: 'close' });
    expect(closed.closed).toBe(true);
    expect(stepState(ticket, closed, 'dns')).toBe('working');
  });

  it('forgets a pass when something changes afterwards', () => {
    const run = doing(both, ...prove);
    const entry = run.fixes[0]?.entry ?? -1;
    expect(goals(ticket, doing(run, { do: 'undo', entry }))).toEqual(['not run', 'not run']);
  });

  it('won’t close with a harmful fix in place, until it’s undone', () => {
    const risky = doing(named, { do: 'fix', fix: 'add-own-entry' }, ...prove);
    expect(goals(ticket, risky)[0]).toBe('passing');
    expect(reply(doing(risky, { do: 'close' }))).toEqual({
      is: 'harm',
      entry: risky.fixes[0]?.entry,
    });

    const entry = risky.fixes[0]?.entry ?? -1;
    const undone = doing(risky, { do: 'undo', entry });
    expect(same(undone.world, named.world)).toBe(true);
    const mended = doing(
      undone,
      { do: 'fix', fix: 'update-record' },
      { do: 'fix', fix: 'clear-saved' },
      ...prove,
      { do: 'close' },
    );
    expect(mended.closed).toBe(true);
  });

  it('undoes one fix and leaves a later one in place', () => {
    const run = doing(both, { do: 'undo', entry: half.fixes[0]?.entry ?? -1 });
    expect(run.fixes.map((each) => each.fix)).toEqual(['clear-saved']);
    expect(run.world.machines?.caller?.dnsCache).toBeUndefined();
    expect(run.world.dnsServers?.['10.20.0.10']?.records['lms.centre.test']?.addresses).toEqual([
      '10.20.4.15',
    ]);
  });
});

describe('typing the wrong name', () => {
  it('leaves nothing in the notes, and says to check the spelling', () => {
    const slips = [type('Resolve-DnsName lsm.centre.test'), type('nslookup lsm')];
    const run = doing(guided, ...slips);
    // The last line does show which server this PC asks, and that's true whatever was asked.
    expect(learned(...slips)).toEqual(['asks-inside']);
    const said = run.log.flatMap(({ shown }) =>
      shown.map(({ note }) => note?.includes('spelling')),
    );
    expect(said).toEqual([true, true]);
  });

  it('still counts the short name, because Windows adds the rest', () => {
    expect(known(doing(guided, type('Resolve-DnsName LMS')))).toContain('answer-old');
  });
});

describe('typed fixes', () => {
  it('aren’t finished while a second computer still has the fault', () => {
    const reset = 'Set-DnsClientServerAddress Ethernet -ResetServerAddresses';
    const solo = doing(start(ticket, 'outside-dns', 'solo'), type('nslookup lms.centre.test'), {
      do: 'name',
      cause: 'outside-dns',
      proof: ['asks-outside', 'answer-none'],
    });
    const seen = doing(solo, type('Resolve-DnsName lms.centre.test'));
    const one = doing({ ...seen, named: { proof: [] } }, type(reset), ...prove);
    expect(goals(ticket, one)).toEqual(['passing', 'failing']);
    const both = doing(
      { ...seen, named: { proof: [] } },
      type(reset),
      type(reset, 'other'),
      ...prove,
    );
    expect(goals(ticket, both)).toEqual(['passing', 'passing']);
    expect(both.fixes.map((each) => each.fix)).toEqual(['reset-dns']);
  });

  it('are held until the cause is named', () => {
    const run = doing(found, type('ipconfig /flushdns'));
    expect(reply(run)?.is).toBe('held');
    expect(run.world).toBe(found.world);
  });

  it('count as the ticket’s own fix when they do the same thing', () => {
    const run = doing(
      named,
      type('Remove-DnsServerResourceRecord centre.test lms A -Force', 'dns01'),
      type('Add-DnsServerResourceRecordA centre.test lms -IPv4 10.20.4.32', 'dns01'),
      type('Clear-DnsClientCache'),
    );
    expect(run.fixes.map((each) => each.fix)).toEqual(['update-record', 'clear-saved']);
  });
});

describe('a saved run', () => {
  it('can be loaded halfway through and finished', () => {
    const loaded = JSON.parse(JSON.stringify(named)) as Run;
    expect(loaded).toEqual(named);
    const done = doing(
      loaded,
      { do: 'fix', fix: 'update-record' },
      { do: 'fix', fix: 'clear-saved' },
      ...prove,
      { do: 'close' },
      { do: 'write', writeUp: { cause: 'a', fix: 'b', prevent: 'c', ticked: [0] } },
      { do: 'compare' },
    );
    expect(done).toMatchObject({ writeUp: { cause: 'a', ticked: [0] }, compared: true });
  });
});

it('notices when a ticket has changed under a saved run', () => {
  expect(fits(ticket, named)).toBe(true);
  expect(fits({ ...ticket, facts: ticket.facts.slice(12) }, named)).toBe(false);
  expect(fits({ ...ticket, causes: [] }, named)).toBe(false);
});

describe('hints', () => {
  it('go straight to naming once the notes prove it, however they were found', () => {
    const lines = ['nslookup lms', 'Resolve-DnsName lms'].map((line) => type(line));
    const run = doing(start(ticket, 'outside-dns', 'solo'), ...lines);
    expect(next(ticket, run)).toEqual({ move: 'name' });
  });

  it('are the same in the first round, which has no path of its own to insist on', () => {
    expect(next(ticket, found)).toEqual({ move: 'name' });
    const run = doing(found, { do: 'hint' });
    expect(helped(run)).toBe(true);
  });

  it('point at each move only after “Show me the rest”, and only once', () => {
    expect(found.showing).toBeUndefined();
    const run = doing(found, { do: 'show' });
    expect(run.showing).toBe(true);
    expect(doing(run, { do: 'show' })).toBe(run);
  });

  it('go one level further each time, and start again on a new move', () => {
    const levels = (run: Run) =>
      run.log.flatMap(({ reply: r }) => (r.is === 'hinted' ? [r.level] : []));
    const run = doing(guided, { do: 'hint' }, { do: 'hint' }, { do: 'hint' }, { do: 'hint' });
    expect(levels(run)).toEqual([1, 2, 3, 3]);
    expect(levels(doing(run, check('other-site'), { do: 'hint' }))).toEqual([1, 2, 3, 3, 1]);
    expect(helped(run)).toBe(true);
    expect(helped(guided)).toBe(false);
  });

  /** The first complete proof that's in the notes. */
  const proofIn = (run: Run) =>
    ticket.causes
      .find(({ id }) => id === run.cause)
      ?.provenBy.find((set) => set.every((each) => known(run).includes(each))) ?? [];

  it.each(ticket.causes)('lead all the way to the end: $round', ({ id }) => {
    let run = start(ticket, id, 'hints');
    for (let i = 0; i < 40 && !run.closed; i++) {
      const move = next(ticket, run);
      const event: Event | undefined =
        move.move === 'check'
          ? check(move.check)
          : move.move === 'mark'
            ? { do: 'mark', step: move.step, as: move.as }
            : move.move === 'name'
              ? {
                  do: 'name',
                  cause: id,
                  proof: proofIn(run),
                }
              : move.move === 'fix'
                ? { do: 'fix', fix: move.fix }
                : move.move === 'prove'
                  ? prove[move.goal]
                  : { do: 'close' };
      run = doing(run, event as Event);
    }
    expect(run.closed).toBe(true);
  });
});
