import type { Ticket } from '../../engine/contract';
import { fact } from '../../engine/learn';
import type { Next } from '../../engine/moves';
import { checkOf, known, type Run, type Stage, stepOf } from '../../engine/run';

export interface Guide {
  says: string; // why this comes next
  go?: { label: string; stage: Stage; step?: string }; // when it's somewhere else on the screen
}

/** What the Guided round says about the next move. The control itself is highlighted in place. */
export function guide(ticket: Ticket, run: Run, next: Next): Guide | null {
  const { stage, step: open } = run;
  const name = ticket.caller.name;
  const at = (id: string) => stage === 'check' && open === id;
  const label = (id: string) => stepOf(ticket, id)?.label ?? '';

  switch (next.move) {
    case 'ask': {
      const why = ticket.questions.find(({ id }) => id === next.question)?.why ?? '';
      return stage === 'ask'
        ? { says: why }
        : { says: `${name} can tell you more.`, go: { label: `Ask ${name}`, stage: 'ask' } };
    }
    case 'check':
      return at(next.step)
        ? { says: checkOf(ticket, next.check).why }
        : {
            says:
              stage === 'ask'
                ? 'That’s enough to start with. Now test the steps, beginning with the first.'
                : `The next step to test is “${label(next.step)}”.`,
            go: { label: `Go to “${label(next.step)}”`, stage: 'check', step: next.step },
          };
    case 'mark': {
      const proof = known(run)
        .map((id) => fact(ticket, id))
        .find(({ shows }) => shows?.step === next.step && shows.state === next.as);
      return at(next.step)
        ? { says: `${proof?.note}. That settles this step, so mark it.` }
        : {
            says: `Your notes settle “${label(next.step)}”.`,
            go: { label: `Go to “${label(next.step)}”`, stage: 'check', step: next.step },
          };
    }
    case 'name':
      return stage === 'fix'
        ? {
            says: 'Read your notes again. Which one of these would make all of them true? Then pick the notes that prove it. It usually takes two.',
          }
        : {
            says: 'You’ve found the broken step, and your notes say why it’s broken.',
            go: { label: 'Name the cause', stage: 'fix' },
          };
    case 'fix':
      return stage === 'fix'
        ? {
            says: run.fixes.length
              ? 'So there’s one more thing to change.'
              : 'Change the thing you found, and nothing else.',
          }
        : { says: 'You’ve named the cause.', go: { label: 'Choose a fix', stage: 'fix' } };
    case 'undo': {
      const harm = ticket.fixes.find(({ id }) => id === next.fix)?.harm;
      return { says: `${harm ?? 'That change isn’t part of the answer.'} Undo it.` };
    }
    case 'prove':
      return {
        says: 'A fix isn’t finished until you’ve seen it work. Run what failed at the start.',
      };
    case 'close':
      return { says: 'What failed at the start works now, so the whole chain does.' };
    case 'write':
      return null;
  }
}
