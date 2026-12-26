import type { Ticket } from '../../engine/contract';
import { fact } from '../../engine/learn';
import type { Next } from '../../engine/moves';
import {
  asked,
  causeOf,
  checkOf,
  goals,
  known,
  type Run,
  ran,
  type Stage,
  stepOf,
  unwanted,
} from '../../engine/run';

export interface Guide {
  does: string; // the move, in a few words
  says: string; // why it comes next
  go?: { label: string; stage: Stage; step?: string }; // when it's somewhere else on the screen
}

/** What the Guided round says about the next move. The control itself is highlighted in place. */
export function guide(ticket: Ticket, run: Run, next: Next): Guide | null {
  const { stage, step: open } = run;
  const name = ticket.caller.name;
  const at = (id: string) => stage === 'check' && open === id;
  const label = (id: string) => stepOf(ticket, id)?.label ?? '';
  const tested = (id: string) => stepOf(ticket, id)?.checks.some((c) => ran(run, c.action));
  const toStep = (id: string) => ({
    label: `Go to “${label(id)}”`,
    stage: 'check' as const,
    step: id,
  });
  // Everything after the cause is named happens in Fix.
  const toFix = stage === 'fix' ? {} : { go: { label: 'Go to Fix', stage: 'fix' as const } };

  switch (next.move) {
    case 'ask': {
      const question = ticket.questions.find(({ id }) => id === next.question);
      return stage === 'ask'
        ? { does: `ask “${question?.text}”`, says: question?.why ?? '' }
        : {
            does: `ask ${name} ${asked(run).length > 0 ? 'another' : 'a'} question.`,
            says: 'It’s the quickest way to narrow this down.',
            go: { label: `Ask ${name}`, stage: 'ask' },
          };
    }
    case 'check': {
      if (at(next.step)) {
        const { label: does, why } = checkOf(ticket, next.check);
        return { does: `${lower(does)}.`, says: why };
      }
      const broken = Object.values(run.marks).includes('broken');
      const earlier = ticket.steps.slice(
        0,
        ticket.steps.findIndex(({ id }) => id === next.step),
      );
      const open = earlier.filter(({ id }) => run.marks[id] !== 'working');
      const unsettled = open.find(({ id }) => tested(id));
      return {
        does: `test “${label(next.step)}”.`,
        says: broken
          ? 'You’ve found a broken step. One more look first: this one tells you what the fix has to be.'
          : ticket.places
            ? stage === 'ask'
              ? 'That’s enough to start with. Now find out where the trouble comes from.'
              : Object.keys(run.marks).length > 0
                ? 'That’s one place settled. This is another that the trouble could come from.'
                : 'It’s one of the places that the trouble could come from.'
            : stage === 'ask'
              ? 'That’s enough to start with. Now test the steps, beginning with the first.'
              : tested(next.step)
                ? 'What you’ve found since points back to this one. The next check shows why.'
                : unsettled
                  ? `You can’t tell yet whether the trouble is at “${unsettled.label}” or further on. This test splits the two.`
                  : earlier.length === 0
                    ? 'It’s the first step, and the ones after it need it.'
                    : open.length === 0
                      ? 'The steps before it have to work first, and they do.'
                      : 'It’s the quickest way to learn more.',
        go: toStep(next.step),
      };
    }
    case 'mark': {
      const proof = known(run)
        .map((id) => fact(ticket, id))
        .findLast(({ shows }) => shows?.step === next.step && shows.state === next.as);
      return {
        does: `mark “${label(next.step)}” as ${next.as}.`,
        says: `Your notes show it: ${proof?.note}.`,
        ...(!at(next.step) && { go: toStep(next.step) }),
      };
    }
    case 'name':
      return stage === 'fix'
        ? {
            does: 'pick the cause, then the notes that prove it.',
            says: 'Which one of these would make all your notes true? One or two notes are usually enough.',
          }
        : {
            does: 'name the cause.',
            says: 'You’ve found the broken step, and your notes say why it’s broken. You don’t have to test every step. When it all works at the end, that tests the rest.',
            go: { label: 'Name the cause', stage: 'fix' },
          };
    case 'fix': {
      const last = run.fixes.at(-1)?.fix;
      const soFar = causeOf(ticket, run.cause).notYet?.find(({ after }) => after === last)?.says;
      const does = `${lower(ticket.fixes.find(({ id }) => id === next.fix)?.label ?? '')}.`;
      return {
        does,
        says: !run.fixes.length
          ? 'Change what you found, and nothing else.'
          : goals(ticket, run).includes('failing')
            ? 'What you changed wasn’t it, or it wasn’t all of it.'
            : `Your last change was only part of it. ${soFar ?? ''}`.trim(),
        ...toFix,
      };
    }
    case 'undo': {
      const { forGood } = ticket.fixes.find(({ id }) => id === next.fix) ?? {};
      return {
        does: forGood ? 'go back to before that change.' : 'undo that change.',
        says: unwanted(ticket, run)?.says ?? 'It isn’t part of the answer.',
        ...toFix,
      };
    }
    case 'prove': {
      const goal = ticket.goal[next.goal];
      return { does: `${lower(goal?.label ?? '')}.`, says: goal?.why ?? '', ...toFix };
    }
    case 'close':
      return {
        does: 'close the ticket.',
        says: 'What failed at the start works now, so every step in the chain does.',
        ...toFix,
      };
    case 'write':
      return null;
  }
}

/** For a label in the middle of a sentence. */
function lower(label: string): string {
  if (/^(Dana|Priya|Marcus|Elena|Sam)\b/.test(label)) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}
