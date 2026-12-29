import parts from '../parts/parts.module.css';
import { TermText } from '../parts/TermText';
import { usePlaying } from './context';
import { guide } from './guide';
import styles from './ticket.module.css';

/** After “Show me”: the next move and the reason for it, with a way there when it's somewhere else. */
export function GuideLine() {
  const { ticket, run, next, send } = usePlaying();
  const line = next && guide(ticket, run, next);
  if (!line) return null;
  const { does, says, go } = line;
  return (
    <div className={styles.guide}>
      <p>
        <b>Next: {does}</b> <TermText>{says}</TermText>
      </p>
      {go && (
        <button
          type="button"
          className={parts.mainButton}
          onClick={() => {
            if (go.step) send({ do: 'open', step: go.step });
            send({ do: 'go', stage: go.stage }, 'panel');
          }}
        >
          {go.label}
        </button>
      )}
    </div>
  );
}
