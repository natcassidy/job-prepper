import { inWords, perform } from '../world/perform';
import type { Check, Fix, StepState, Ticket } from './contract';
import { amounts, fact, teach } from './learn';
import { readings } from './read';
import {
  begun,
  broken,
  causeOf,
  checked,
  checkOf,
  fromCaller,
  goals,
  idle,
  known,
  type Level,
  nearly,
  type Run,
  replaced,
  stepOf,
  stillNeeds,
  unwanted,
} from './run';

/** The next thing to do on the way to a closed ticket. Hints lead up to it, and “Show me” points at it. */
export type Next =
  | { move: 'check'; step: string; check: string }
  | { move: 'read'; entry: number }
  | { move: 'mark'; step: string; as: StepState }
  | { move: 'name' }
  | { move: 'fix'; fix: string }
  | { move: 'undo'; entry: number; fix?: string }
  | { move: 'prove'; goal: number }
  | { move: 'close' }
  | { move: 'write' };

export function next(ticket: Ticket, run: Run): Next {
  if (run.closed) return { move: 'write' };
  return run.named ? afterNaming(ticket, run) : beforeNaming(ticket, run);
}

function beforeNaming(ticket: Ticket, run: Run): Next {
  const { path, provenBy, breaks } = causeOf(ticket, run.cause);
  // Learners choose their own checks, and may get there another way. Don't send them back for more.
  const found = amounts(ticket, known(run));
  if (provenBy.some((set) => set.every((id) => found.includes(id)))) return { move: 'name' };

  // What they've run already comes before anything new, if there's something in it for the proof.
  const wanted = provenBy.flatMap((set) => parts(ticket, set));
  const unread = run.log.flatMap((_, entry) => {
    const left = readings(ticket, run, entry).filter(({ right }) => right);
    return left.length > 0 ? [{ entry, matters: left.some(({ id }) => wanted.includes(id)) }] : [];
  });
  const matters = unread.findLast((each) => each.matters);
  if (matters) return { move: 'read', entry: matters.entry };
  if (unread.at(-1)?.entry === run.log.length - 1)
    return { move: 'read', entry: run.log.length - 1 };

  const shown = (step: string) =>
    known(run).flatMap((id) => {
      const { shows } = fact(ticket, id);
      return shows?.step === step ? [shows.state] : [];
    });
  const undone = path.flatMap((move) => {
    if (!('check' in move) || checked(ticket, run, checkOf(ticket, move.check))) return [];
    const step = ticket.steps.find((each) => each.checks.some(({ id }) => id === move.check));
    return [{ step: step?.id ?? '', check: move.check }];
  });

  // Whoever has the broken step already wants the rest of the proof, not the steps before it.
  const has = provenBy.some((set) => parts(ticket, set).some((id) => seen(run).includes(id)));
  if (has || run.marks[breaks] === 'broken' || shown(breaks).includes('broken')) {
    const missing = stillNeeds(ticket, run, known(run));
    const gives = (id: string) =>
      teaches(ticket, run, checkOf(ticket, id)).some((each) => missing.includes(each));
    const all = ticket.steps.flatMap(({ id, checks }) =>
      checks.map((check) => ({ step: id, check: check.id })),
    );
    const one = [...undone, ...all].find(({ check }) => gives(check));
    if (one) return { move: 'check', ...one };
  }

  // A step the learner has settled is left alone, and so is one whose mark has nothing behind it.
  const settledAs = (step: string) =>
    step !== breaks && (run.marks[step] === 'working' || shown(step).includes('working'));
  for (const move of path) {
    if ('mark' in move && run.marks[move.mark] !== move.as && shown(move.mark).includes(move.as)) {
      return { move: 'mark', step: move.mark, as: move.as };
    }
    if ('check' in move) {
      const one = undone.find(({ check }) => check === move.check);
      if (one && !settledAs(one.step)) return { move: 'check', ...one };
    }
  }
  const [any] = undone;
  return any ? { move: 'check', ...any } : { move: 'name' };
}

/** Some facts, with everything they're worked out from. */
function parts(ticket: Ticket, ids: string[]): string[] {
  return ids.flatMap((id) => [id, ...parts(ticket, fact(ticket, id).from ?? [])]);
}

/** What the learner found out, without what the caller said. */
function seen(run: Run): string[] {
  return run.notes.flatMap((note) => (note.entry === fromCaller ? [] : [note.fact]));
}

function teaches(ticket: Ticket, run: Run, check: Check): string[] {
  const world = broken(ticket, causeOf(ticket, run.cause));
  return teach(ticket, perform(world, check.action).observed, known(run));
}

function afterNaming(ticket: Ticket, run: Run): Next {
  const bad = unwanted(ticket, run);
  if (bad) return { move: 'undo', entry: bad.entry, ...(bad.fix && { fix: bad.fix }) };

  const states = goals(ticket, run);
  if (states.every((state) => state === 'passing')) return { move: 'close' };

  const inPlace = run.fixes
    .filter((each) => !idle(run, each) && !replaced(run, each))
    .map((each) => each.fix);
  const follows = ticket.fixes.find(({ id }) => id === inPlace.at(-1))?.next;
  if (follows) return { move: 'fix', fix: follows };

  const notRun = states.indexOf('not run');
  const failing = states.includes('failing');
  if (inPlace.length > 0 && notRun >= 0 && !failing) return { move: 'prove', goal: notRun };

  // Something still fails. Carry on with the solution that's furthest along.
  const left = causeOf(ticket, run.cause)
    .solvedBy.map((fixes) => fixes.filter((id) => !inPlace.includes(id)))
    .sort((a, b) => a.length - b.length);
  const [fix] = left[0] ?? [];
  if (fix) return { move: 'fix', fix };

  // Every part of the solution is in. A restart may have come too early to count.
  const solution = causeOf(ticket, run.cause).solvedBy.flat();
  const redo = ticket.fixes.find(({ id, again }) => again && solution.includes(id));
  if (redo && inPlace.at(-1) !== redo.id) return { move: 'fix', fix: redo.id };

  // Or something else that was changed is in the way.
  const extra = run.fixes.findLast((each) => !each.fix || !solution.includes(each.fix));
  if (extra) return { move: 'undo', entry: extra.entry, ...(extra.fix && { fix: extra.fix }) };
  return { move: 'prove', goal: Math.max(0, states.indexOf('failing')) };
}

/** One level further on the same move, or back to the first level when the move is new. */
export function hint(ticket: Ticket, run: Run): { about: string; level: Level; says: string } {
  const move = next(ticket, run);
  const about = JSON.stringify(move);
  const level = run.hint?.about === about ? (Math.min(3, run.hint.level + 1) as Level) : 1;
  return { about, level, says: words(ticket, run, move)[level - 1] ?? '' };
}

/** A nudge, something narrower, then the exact move. */
function words(ticket: Ticket, run: Run, move: Next): [string, string, string] {
  const cause = causeOf(ticket, run.cause);
  switch (move.move) {
    case 'check': {
      const step = stepOf(ticket, move.step);
      const check = checkOf(ticket, move.check);
      const begun = step?.checks.some((each) => checked(ticket, run, each));
      return [
        begun
          ? `There’s more to find out about “${step?.label}”.`
          : `You haven’t tested “${step?.label}” yet.`,
        check.hint ?? `There’s a way to test “${step?.label}” that would help. ${check.why}`,
        exactly(run, check),
      ];
    }
    case 'read': {
      const { event } = run.log[move.entry] ?? {};
      const right = readings(ticket, run, move.entry).filter((each) => each.right);
      const what =
        event?.do === 'act' && event.action.do === 'run'
          ? `what “${event.action.command}” printed`
          : 'what you opened';
      return [
        'You’ve run something and not said what it told you yet.',
        `Read ${what} again, and pick what it shows.`,
        `It shows this: ${right.map(({ says }) => says).join('. ')}.`,
      ];
    }
    case 'mark': {
      const label = stepOf(ticket, move.step)?.label;
      const proof = known(run).findLast((id) => {
        const { shows } = fact(ticket, id);
        return shows?.step === move.step && shows.state === move.as;
      });
      const because = proof ? ` Your notes say: ${fact(ticket, proof).note}.` : '';
      return [
        'Your notes already settle one of the steps.',
        `Look at “${label}” again. What do your notes say about it?`,
        `Mark “${label}” as ${move.as}.${because}`,
      ];
    }
    case 'name': {
      const last = run.log.findLast(({ event }) => event.do === 'name');
      if (last?.event.do === 'name' && last.reply.is === 'thin') {
        const missing = stillNeeds(ticket, run, last.event.proof);
        const notes = missing.map((id) => `“${fact(ticket, id).note}”`).join(' and ');
        return [
          'You have the right cause. It’s the proof that isn’t complete.',
          cause.doubts[missing[0] ?? ''] ?? '',
          `Add ${notes} to your proof.`,
        ];
      }
      const found = amounts(ticket, known(run));
      const proof = cause.provenBy.find((set) => set.every((id) => found.includes(id)));
      const notes = (proof ?? []).map((id) => fact(ticket, id).note);
      return [
        'You have enough to name the cause.',
        `What would explain this? ${notes.join('. ')}.`,
        `The cause is: ${cause.label}.`,
      ];
    }
    case 'fix': {
      const fix = ticket.fixes.find(({ id }) => id === move.fix);
      const half = begun(ticket, run)?.half;
      const near = nearly(ticket, run);
      if (half || near?.done)
        return [
          'You’re on the way. There’s a second part to it.',
          half ??
            `“${near?.fix.label}” takes ${near?.fix.actions.length} commands. Which is missing?`,
          fix ? inFull(run, fix, near?.done || 1) : '',
        ];
      if (near)
        return [
          'That’s the right command. Something in it isn’t right yet.',
          'Compare each part of what you typed with what you found out. Which computer is it about?',
          fix ? inFull(run, fix) : '',
        ];
      const soFar = cause.notYet?.find(({ after }) => run.fixes.some((each) => each.fix === after));
      return [
        soFar
          ? 'Your change went in, and something is still in the way.'
          : 'Choose the change that corrects what you found, and nothing else.',
        soFar?.says ?? `It has to put this right: ${cause.label}.`,
        fix ? inFull(run, fix) : '',
      ];
    }
    case 'undo': {
      const fix = ticket.fixes.find(({ id }) => id === move.fix);
      return [
        'Something you changed shouldn’t stay that way.',
        unwanted(ticket, run)?.says ?? 'One of your changes isn’t part of the answer.',
        fix ? `Undo “${fix.label}”.` : 'Undo what you typed.',
      ];
    }
    case 'prove': {
      const goal = ticket.goal[move.goal];
      const some = goals(ticket, run).includes('passing');
      return [
        some
          ? 'That works. There’s more to see before you close it.'
          : 'A fix isn’t finished until you’ve seen it work.',
        some ? (goal?.why ?? '') : 'Run the check that failed at the start again.',
        goal ? exactly(run, goal) : '',
      ];
    }
    case 'close':
      return ['It works.', 'Everything you needed to see again has passed.', 'Close the ticket.'];
    case 'write':
      return [
        'Say what was wrong, in words the caller would follow.',
        'Name the broken step, what you changed, and one change that would stop it happening again.',
        'Save what you have, then compare it with the model answer.',
      ];
  }
}

/** What to do, to the letter: the computer and the command, or the thing to open. */
function exactly(run: Run, { label, action }: Pick<Check, 'label' | 'action'>): string {
  if (action.do !== 'run') return `${label}.`;
  return `On ${run.world.machines?.[action.on]?.label}, type: ${action.command}`;
}

/** A whole fix, one part after the other. `done` is how many of them are in place. */
function inFull(run: Run, { label, actions }: Fix, done = 0): string {
  if (actions.every(({ do: how }) => how !== 'run')) return `Choose “${label}”.`;
  const left = actions.slice(done);
  const says = left.map((action) => {
    if (action.do === 'run') return exactly(run, { label, action });
    const { where, does } = inWords(run.world, action);
    return `${where}: ${does}`;
  });
  return `${label}. ${says.join('. Then: ')}`;
}
