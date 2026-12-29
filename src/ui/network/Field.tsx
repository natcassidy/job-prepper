import { useId } from 'react';
import styles from './Network.module.css';

/** One short thing to type, such as an address. */
export function Field(props: {
  label: string;
  value: string;
  set: (value: string) => void;
  short?: boolean;
}) {
  const { label, value, set, short } = props;
  const id = useId();
  return (
    <div className={styles.field} data-short={short}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        onChange={({ target }) => set(target.value)}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
}
