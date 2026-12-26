import { describe, expect, it } from 'vitest';
import { ticket as app } from '../tickets/app-died-overnight';
import { ticket as folder } from '../tickets/missing-folder';
import type { Ticket } from './contract';
import { next } from './moves';
import { review } from './review';
import { causeOf, checkOf, type Event, play, type Reply, type Run, start } from './run';

// SPOILERS: this repairs the eighth and tenth tickets, well and badly.

const doing = (ticket: Ticket, run: Run, ...events: Event[]): Run =>
  events.reduce((each, event) => play(ticket, each, event), run);
const reply = (run: Run): Reply | undefined => run.log.at(-1)?.reply;
const check = (ticket: Ticket, id: string): Event => ({
  do: 'act',
  action: checkOf(ticket, id).action,
});
const type = (on: string, command: string): Event => ({
  do: 'act',
  action: { do: 'run', on, command },
  typed: true,
});
const fix = (id: string): Event => ({ do: 'fix', fix: id });
const prove = (ticket: Ticket): Event[] => ticket.goal.map(({ action }) => ({ do: 'act', action }));

/** A run with its cause named, by way of the worked example. */
function named(ticket: Ticket, id: string): Run {
  const cause = causeOf(ticket, id);
  const moves = cause.path.map((move): Event => {
    if ('ask' in move) return { do: 'ask', question: move.ask };
    if ('check' in move) return check(ticket, move.check);
    return { do: 'mark', step: move.mark, as: move.as };
  });
  const run = doing(ticket, start(ticket, id, cause.round), ...moves);
  return doing(ticket, run, { do: 'name', cause: id, proof: cause.provenBy[0] ?? [] });
}

describe('a step that fails because of another one', () => {
  it('says which note shows that', () => {
    const run = doing(app, start(app, 'half-updated', 'hints'), check(app, 'app-log'), {
      ...{ do: 'mark', step: 'starts', as: 'broken' },
    });
    expect(reply(run)).toEqual({ is: 'no-evidence', result: 'closed-itself' });
    expect(run.marks.starts).toBeUndefined();
  });
});

describe('a repair in two parts', () => {
  it('leads on to the second, before there’s anything to see', () => {
    const run = doing(folder, named(folder, 'deleted-today'), fix('restore-snapshot'));
    expect(next(folder, run)).toMatchObject({ move: 'fix', fix: 'put-in' });
  });

  it('isn’t finished when only the first command was typed, even if it works', () => {
    const remove =
      'DISM /Online /Remove-Package /PackageName:Package_for_RollupFix~31bf3856ad364e35~amd64~~26100.59117.1.8 /NoRestart';
    const works = doing(
      app,
      named(app, 'update-breaks-it'),
      type('app01', remove),
      fix('restart'),
      ...prove(app),
      { do: 'close' },
    );
    expect(works.closed).toBe(false);
    expect(reply(works)).toMatchObject({ is: 'half' });
  });

  it('can be done again when it did nothing the first time', () => {
    const early = doing(folder, named(folder, 'deleted-today'), fix('put-in'));
    const run = doing(folder, early, fix('restore-snapshot'), fix('put-in'), ...prove(folder), {
      do: 'close',
    });
    expect(run.closed).toBe(true);
  });
});

describe('a change nobody needed', () => {
  it('has to be undone when it left something behind', () => {
    const two = doing(
      folder,
      named(folder, 'moved'),
      fix('restore-snapshot'),
      fix('put-in'),
      ...prove(folder),
      { do: 'close' },
    );
    expect(reply(two)).toMatchObject({ is: 'harm' });
    const entry = two.fixes.at(-1)?.entry ?? -1;
    const one = doing(folder, two, { do: 'undo', entry }, fix('move-back'), ...prove(folder), {
      do: 'close',
    });
    expect(one.closed).toBe(true);
  });

  it('is said to have no way back, when at work there’d be none', () => {
    const all = doing(folder, named(folder, 'deleted-today'), fix('restore-all'));
    const back = doing(folder, all, { do: 'undo', entry: all.fixes[0]?.entry ?? -1 });
    expect(reply(back)).toEqual({ is: 'undone', forGood: true });
  });
});

describe('an old copy', () => {
  const restored = doing(
    folder,
    named(folder, 'deleted-earlier'),
    fix('restore-backup'),
    fix('put-in'),
    fix('backup-on'),
  );

  it('doesn’t close the ticket until the caller knows how old it is', () => {
    const untold = doing(folder, restored, ...prove(folder), { do: 'close' });
    expect(reply(untold)).toEqual({ is: 'not-proven' });
    const told = doing(folder, restored, fix('tell'), ...prove(folder), { do: 'close' });
    expect(told.closed).toBe(true);
  });

  it('counts the same when it was typed', () => {
    const typed = doing(
      folder,
      named(folder, 'deleted-earlier'),
      type(
        'files01',
        'robocopy "\\\\nas01\\backups\\files01\\2027-10-27\\Courses\\First Aid" "D:\\Courses\\First Aid" /E',
      ),
      type('files01', 'Enable-ScheduledTask "Nightly backup"'),
      fix('tell'),
      ...prove(folder),
      { do: 'close' },
    );
    expect(typed.closed).toBe(true);
  });

  it('is looked back on without calling any of it a detour', () => {
    const done = doing(folder, restored, fix('tell'), ...prove(folder), { do: 'close' });
    expect(review(folder, done)).toBeTruthy();
  });
});
