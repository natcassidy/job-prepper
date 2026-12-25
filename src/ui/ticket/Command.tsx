import { Fragment } from 'react';
import styles from './Output.module.css';

/** A command that wraps between words, never in the middle of “-Name” if it can help it. */
export function Command({ children }: { children: string }) {
  return children.split(' ').map((word, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the words of a command never move
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className={styles.word}>{word}</span>
    </Fragment>
  ));
}
