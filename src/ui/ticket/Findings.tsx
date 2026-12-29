import { fact } from '../../engine/learn';
import type { Entry, Shown } from '../../engine/run';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import { Output } from './Output';
import styles from './ticket.module.css';
import { Why } from './Why';

/** One log entry's output, with what it proves underneath. */
export function Findings({ entry }: { entry: Entry }) {
  const { ticket, run, typing } = usePlaying();
  return entry.shown.map((shown, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: a log entry never changes
    <div key={i} className={styles.finding}>
      <Output shown={shown} world={run.world} marks={typing ? [] : highlights(ticket, shown)} />
      <Proved ids={shown.facts} />
      {i === entry.shown.length - 1 && entry.reply.is === 'shown' && !typing && !run.named && (
        <Why entry={entry} />
      )}
    </div>
  ));
}

function highlights(ticket: Parameters<typeof fact>[0], shown: Shown): string[] {
  return shown.facts.flatMap((id) => fact(ticket, id).highlight ?? []);
}

/** The notes something added. What they mean is only volunteered in the Guided round. */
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
