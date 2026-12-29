import { commandFor } from '../../world/console';
import { Command } from './Command';
import { usePlaying } from './context';
import { placeName } from './placeNames';
import styles from './ticket.module.css';

/**
 * The Guided round's help with the console: which commands this step can be tested with, what each
 * is for and how it's written. Which one to run, on which computer, and what the answer means are
 * the learner's to work out.
 */
export function Ways() {
  const { ticket, run, typing } = usePlaying();
  const step = ticket.steps.find(({ id }) => id === run.step);
  if (!typing || run.round !== 'guided' || run.stage !== 'check' || ticket.clock || !step) {
    return null;
  }
  const lines = new Map<string, { summary: string; written: Set<string> }>();
  const windows = new Set<string>();
  for (const { action } of step.checks) {
    if (action.do === 'look') windows.add(placeName(run, action.at));
    const command = action.do === 'run' && commandFor(action.command);
    if (!command) continue;
    const known = lines.get(command.name) ?? { summary: command.summary, written: new Set() };
    known.written.add(action.command);
    lines.set(command.name, known);
  }

  return (
    <section aria-labelledby="ways" className={styles.howto}>
      <h3 id="ways">Ways to test “{step.label}”</h3>
      {[...lines].map(([name, { summary, written }]) => (
        <details key={name} className={styles.way}>
          <summary>
            <code>{name}</code> <span>{summary}.</span>
          </summary>
          <p>Written out:</p>
          {[...written].map((line) => (
            <p key={line}>
              <code>
                <Command>{line}</Command>
              </code>
            </p>
          ))}
        </details>
      ))}
      {windows.size > 0 && (
        <p>
          {lines.size > 0 ? 'Or open' : 'There’s nothing to type for this one. Open'}, under the
          console: {new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(windows)}.
        </p>
      )}
      {lines.size > 0 && (
        <p>
          You choose the computer to run it on, and the same command can say something else there.
        </p>
      )}
    </section>
  );
}
