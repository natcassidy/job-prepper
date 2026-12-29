import type { ReactNode } from 'react';
import styles from './Network.module.css';

/** Rows and columns, in a box of their own that scrolls when they don't fit. */
export function Table(props: {
  name: string;
  heads: string[];
  rows: { key: string; cells: ReactNode[]; quiet?: boolean }[];
  none: string; // what to say when there are no rows
}) {
  const { name, heads, rows, none } = props;
  if (rows.length === 0) return <p className={styles.none}>{none}</p>;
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
