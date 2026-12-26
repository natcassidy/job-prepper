import { type CSSProperties, type KeyboardEvent, type ReactNode, useId } from 'react';
import styles from './Chain.module.css';
import { Icon, type IconName } from './Icon';

export type StepStatus = 'unknown' | 'working' | 'broken';

export type ChainStep = {
  id: string;
  name: string;
  /** The technical word, shown smaller under the plain one. */
  term: string;
  status: StepStatus;
  /** Something was checked here, and it didn't settle the step. */
  looked?: boolean;
};

const words: Record<StepStatus, string> = {
  unknown: 'Not checked',
  working: 'Working',
  broken: 'Broken',
};

/**
 * The cable. It's live out of each working step, stops at a broken one and is dashed everywhere
 * else. With `onOpen`, each step is a button. `inside` goes under the open step, for narrow screens
 * where the chain is a list and the work happens in place.
 */
export function Chain(props: {
  caption: string;
  steps: ChainStep[];
  open?: string | undefined;
  next?: string | undefined;
  onOpen?: (id: string) => void;
  inside?: ReactNode;
  /** True when a fix has just been proven, so the cable fills from one end to the other. */
  live?: boolean;
}) {
  const { caption, steps, open, next, onOpen, inside, live } = props;
  const id = useId();

  function move(event: KeyboardEvent<HTMLOListElement>) {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-step]')];
    const at = buttons.indexOf(event.target as HTMLElement);
    if (!by || at < 0) return;
    event.preventDefault();
    buttons[at + by]?.focus();
  }

  return (
    <div className={styles.path}>
      <p id={id} className={styles.caption}>
        {caption}
      </p>
      <ol
        className={styles.chain}
        aria-labelledby={id}
        onKeyDown={move}
        style={{ '--live': live ? 1 : 0 } as CSSProperties}
      >
        {steps.map((step, i) => {
          const isOpen = step.id === open;
          const icon: IconName = isOpen && step.status === 'unknown' ? 'checking' : step.status;
          const label = (
            <>
              <span className={styles.name}>{step.name}</span>
              <span className={styles.term}>{step.term}</span>
              <span className={styles.status}>
                <Icon name={icon} />
                {isOpen && step.status === 'unknown'
                  ? 'Checking'
                  : step.looked && step.status === 'unknown'
                    ? 'Looked at'
                    : words[step.status]}
              </span>
            </>
          );
          const classes = [
            styles[step.status],
            isOpen && styles.open,
            step.id === next && styles.next,
          ];
          return (
            <li
              key={step.id}
              className={classes.filter(Boolean).join(' ')}
              style={{ '--place': i } as CSSProperties}
            >
              {i < steps.length - 1 && <span className={styles.cable} />}
              {onOpen ? (
                <button
                  type="button"
                  className={styles.step}
                  data-step={step.id}
                  aria-current={isOpen ? 'step' : undefined}
                  onClick={() => onOpen(step.id)}
                >
                  {label}
                </button>
              ) : (
                <div className={styles.still}>{label}</div>
              )}
              {isOpen && inside}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
