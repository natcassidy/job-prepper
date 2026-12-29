import type { Fault } from '../../network/faults';
import { names } from '../../network/names';
import { Command } from '../ticket/Command';
import styles from './Network.module.css';

/** A short way to a fault: what to type, on which computer, and what it says. */
export function Trail({ fault }: { fault: Fault }) {
  return (
    <ol className={styles.trail}>
      {fault.trail.map(({ on, type, says }) => (
        <li key={says}>
          {on && type && (
            <>
              <code>
                <Command>{type}</Command>
              </code>{' '}
              on {names[on]}.{' '}
            </>
          )}
          {says}
        </li>
      ))}
    </ol>
  );
}
