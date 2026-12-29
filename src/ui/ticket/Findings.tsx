import { fact } from '../../engine/learn';
import { type Entry, known, type Shown } from '../../engine/run';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import { Output } from './Output';
import { isPointed } from './Reading';
import styles from './ticket.module.css';
import { Why } from './Why';

/** One log entry's output, with what it proves underneath. */
export function Findings({ entry }: { entry: Entry }) {
  const { ticket, run, next } = usePlaying();
  const at = run.log.indexOf(entry);
  // What the learner is reading, or has just read, is said beside the question instead.
  const last = run.log.at(-1)?.event;
  const asked = entry.reply.is === 'shown' && entry.reply.asks;
  const quiet = asked && (at === run.log.length - 1 || (last?.do === 'read' && last.entry === at));
  const marked = !!next || isPointed(run.log, at);
  return entry.shown.map((shown, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: a log entry never changes
    <div key={i} className={styles.finding}>
      <Output shown={shown} world={run.world} marks={marked ? highlights(ticket, shown) : []} />
      {!quiet && <Proved ids={shown.facts.filter((id) => known(run).includes(id))} />}
      {i === entry.shown.length - 1 && entry.reply.is === 'shown' && next && !run.named && (
        <Why entry={entry} />
      )}
    </div>
  ));
}

/** The part of a result that its facts are in. It's only marked for someone who asks. */
export function highlights(ticket: Parameters<typeof fact>[0], shown: Shown): string[] {
  return shown.facts.flatMap((id) => fact(ticket, id).highlight ?? []);
}

/** The notes a result is behind. What they mean is only volunteered in the Guided round. */
export function Proved({ ids }: { ids: string[] }) {
  const { ticket, explains } = usePlaying();
  if (ids.length === 0) return null;
  return (
    <div className={styles.proved}>
      {ids.map((id) => {
        const { note, means } = fact(ticket, id);
        return (
          <p key={id}>
            <b>{note}.</b> {explains && <TermText>{means}</TermText>}
          </p>
        );
      })}
    </div>
  );
}
