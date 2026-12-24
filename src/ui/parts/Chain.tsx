import { useId } from 'react';
import styles from './Chain.module.css';

export type StepStatus = 'unknown' | 'working' | 'broken';

export type ChainStep = {
  name: string;
  /** The technical word, shown smaller under the plain one. */
  term: string;
  status: StepStatus;
};

const words: Record<StepStatus, string> = {
  unknown: 'Not checked',
  working: 'Working',
  broken: 'Broken',
};

/**
 * The cable. It's live out of each working step, stops at a broken one and is dashed everywhere
 * else. A picture for now: steps become buttons when there's a ticket to work on.
 */
export function Chain({ caption, steps }: { caption: string; steps: ChainStep[] }) {
  const id = useId();
  return (
    <div className={styles.path}>
      <p id={id} className={styles.caption}>
        {caption}
      </p>
      <ol className={styles.chain} aria-labelledby={id}>
        {steps.map((step) => (
          <li key={step.name} className={styles[step.status]}>
            <span className={styles.name}>{step.name}</span>
            <span className={styles.term}>{step.term}</span>
            <span className={styles.status}>
              <StatusIcon status={step.status} />
              {words[step.status]}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const icons: Record<StepStatus, string> = {
  unknown: 'M4 8h8',
  working: 'M3 8.5 6.5 12 13 4.5',
  broken: 'm4 4 8 8m0-8-8 8',
};

function StatusIcon({ status }: { status: StepStatus }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d={icons[status]} />
    </svg>
  );
}
