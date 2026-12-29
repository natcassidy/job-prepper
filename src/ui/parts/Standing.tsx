import type { Status } from '../../progress/schedule';
import styles from './Standing.module.css';

const shapes: Record<Status, string> = {
  'Not started': '',
  'Under way': 'M8 8V3a5 5 0 0 0-5 5z',
  'Done with help': 'M8 3a5 5 0 0 0 0 10z',
  'Done alone': 'M8 3a5 5 0 0 0 0 10a5 5 0 0 0 0-10z',
};

/** How far someone has got with something: an empty, quarter, half or full circle, and the words. */
export function Standing({ status }: { status: Status }) {
  return (
    <span className={styles.standing}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" />
        <path d={shapes[status]} />
      </svg>
      {status}
    </span>
  );
}
