import type { ReactNode } from 'react';
import { useMedia } from '../parts/useMedia';
import styles from './Network.module.css';

/** Rows and columns. On a phone, a wide one turns into a list, so nothing is off the side. */
export function Table(props: {
  name: string;
  heads: string[];
  rows: { key: string; cells: ReactNode[]; quiet?: boolean }[];
  none: string; // what to say when there are no rows
}) {
  const { name, heads, rows, none } = props;
  const narrow = useMedia('(max-width: 699px)');
  if (rows.length === 0) return <p className={styles.none}>{none}</p>;
  if (narrow && heads.length > 3) {
    return (
      <ul className={styles.stack} aria-label={name}>
        {rows.map(({ key, cells, quiet }) => (
          <li key={key} data-quiet={quiet}>
            <dl>
              {cells.map(
                (cell, i) =>
                  cell && (
                    <div key={heads[i]}>
                      <dt>{heads[i]}</dt>
                      <dd>{cell}</dd>
                    </div>
                  ),
              )}
            </dl>
          </li>
        ))}
      </ul>
    );
  }
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so it has to take focus
    <section className={styles.table} aria-label={name} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {heads.map((head) => (
              <th key={head} scope="col">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells, quiet }) => (
            <tr key={key} data-quiet={quiet}>
              {cells.map((cell, i) => (
                <td key={heads[i]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
