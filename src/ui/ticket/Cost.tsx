import type { Action } from '../../engine/contract';
import { time } from '../../engine/run';
import { perform } from '../../world/perform';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import { long, short } from './minutes';
import styles from './ticket.module.css';

/** What something will take off the class clock, on its button. Nothing once the class is going. */
export function Cost({ actions }: { actions: Action[] }) {
  const { ticket, run } = usePlaying();
  const clock = time(ticket, run);
  if (!clock || clock.began) return null;
  let world = run.world;
  let minutes = 0;
  for (const action of actions) {
    const done = perform(world, action);
    minutes += done.minutes;
    world = done.world;
  }
  return (
    <span className={styles.cost}>
      <span aria-hidden="true">{short(minutes)}</span>
      <span className={parts.hidden}>, takes {long(minutes)}</span>
    </span>
  );
}
