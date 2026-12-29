import type { Found } from '../../network/notes';
import { Trail } from '../network/Trail';
import parts from '../parts/parts.module.css';
import styles from './Notebook.module.css';

/** The faults they've found on the network, in the order of the calls. */
export function Calls({ calls }: { calls: Found[] }) {
  return calls.map(({ id, title, helped, fault }) => (
    <article key={id} className={parts.card}>
      <div className={styles.head}>
        <div>
          <h3>{title}</h3>
          <p className={parts.quiet}>{helped ? 'Done with help' : 'Done alone'}</p>
        </div>
        <a href={`#network/${id}`}>
          Play it again<span className={parts.hidden}>: {title}</span>
        </a>
      </div>
      <dl>
        <div>
          <dt>What was wrong</dt>
          <dd>{fault.was}</dd>
        </div>
        <div>
          <dt>A short way to it</dt>
          <dd>
            <Trail fault={fault} />
          </dd>
        </div>
        <div>
          <dt>What would stop it happening again</dt>
          <dd>{fault.prevent}</dd>
        </div>
      </dl>
    </article>
  ));
}
