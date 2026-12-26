import type { StepState, Ticket } from './contract';
import { amounts, fact } from './learn';
import {
  asked,
  begun,
  causeOf,
  checked,
  checkOf,
  goals,
  idle,
  known,
  type Level,
  type Run,
  replaced,
  stepOf,
  stillNeeds,
  unwanted,
} from './run';

/** The next thing to do on the way to a closed ticket. Guided points at it. Hints lead up to it. */
export type Next =
  | { move: 'ask'; question: string }
  | { move: 'check'; step: string; check: string }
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
  const { path, provenBy } = causeOf(ticket, run.cause);
  // Someone choosing their own checks may get there another way. Don't send them back for more.
  const found = amounts(ticket, known(run));
  if (run.round !== 'guided' && provenBy.some((set) => set.every((id) => found.includes(id)))) {
    return { move: 'name' };
  }
  for (const move of path) {
    if ('ask' in move) {
      if (!asked(run).includes(move.ask)) return { move: 'ask', question: move.ask };
    } else if ('check' in move) {
      if (!checked(ticket, run, checkOf(ticket, move.check))) {
        const step = ticket.steps.find((each) => each.checks.some(({ id }) => id === move.check));
        return { move: 'check', step: step?.id ?? '', check: move.check };
      }
    } else if (run.marks[move.mark] !== move.as) {
      return { move: 'mark', step: move.mark, as: move.as };
    }
  }
  return { move: 'name' };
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
    case 'ask': {
      const text = ticket.questions.find(({ id }) => id === move.question)?.text;
      return [
        `${ticket.caller.name} knows more than you’ve asked about.`,
        'One question you haven’t asked would narrow this down.',
        `Ask: “${text}”`,
      ];
    }
    case 'check': {
      const step = stepOf(ticket, move.step);
      const check = checkOf(ticket, move.check);
      const begun = step?.checks.some((each) => checked(ticket, run, each));
      return [
        begun
          ? `There’s more to find out about “${step?.label}”.`
          : `You haven’t tested “${step?.label}” yet.`,
        check.hint ?? `One of the checks under “${step?.label}” would help. ${check.why}`,
        run.round === 'solo'
          ? exactly(check.label, check.action)
          : `Open “${step?.label}” and choose “${check.label}”.`,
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
      if (half)
        return ['You’re on the way. There’s a second part to it.', half, `Choose “${fix?.label}”.`];
      const soFar = cause.notYet?.find(({ after }) => run.fixes.some((each) => each.fix === after));
      return [
        soFar
          ? 'Your change went in, and something is still in the way.'
          : 'Choose the change that corrects what you found, and nothing else.',
        // The other rounds have said it already, under the check that still failed.
        (run.round === 'solo' && soFar?.says) || `It has to put this right: ${cause.label}.`,
        `Choose “${fix?.label}”.`,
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
        goal ? exactly(goal.label, goal.action) : '',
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

function exactly(label: string, action: { do: string; command?: string }): string {
  return action.do === 'run' ? `${label}: ${action.command}` : `${label}.`;
}
