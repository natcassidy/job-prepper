import { type KeyboardEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { names } from '../../network/names';
import type { HostId } from '../../network/net';
import { commandNames } from '../../network/windows';
import parts from '../parts/parts.module.css';
import { Command } from '../ticket/Command';
import styles from '../ticket/Console.module.css';
import { Printed } from '../ticket/Printed';
import type { Opened } from './Device';

/** The command line of one computer. It looks and works like the one in a ticket. */
export function Prompt({ play, send, on }: Opened & { on: HostId }) {
  const [line, setLine] = useState('');
  const [back, setBack] = useState(0); // how far back in the history
  const screen = useRef<HTMLDivElement>(null);
  const id = useId();
  const typed = play.typed[on] ?? [];
  const host = names[on].toUpperCase();

  // biome-ignore lint/correctness/useExhaustiveDependencies: new output, new place to scroll to
  useLayoutEffect(() => {
    const box = screen.current;
    const latest = box?.lastElementChild as HTMLElement | null;
    // To the end, unless the last answer is longer than the window. Then to where it starts.
    if (box && latest) box.scrollTop = latest.offsetTop - 8;
  }, [typed.length]);

  function enter() {
    const command = line.trim();
    setLine('');
    setBack(0);
    if (!command) return;
    send(
      /^(cls|clear|clear-host)$/i.test(command)
        ? { do: 'clear', on }
        : { do: 'type', on, line: command },
    );
  }

  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const to = Math.max(0, Math.min(typed.length, back + (event.key === 'ArrowUp' ? 1 : -1)));
      setBack(to);
      setLine(to ? (typed.at(-to)?.command ?? '') : '');
    } else if (event.key === 'Escape') {
      setLine('');
      setBack(0);
    } else if (event.key === 'Tab') {
      const found = line && commandNames.find((name) => starts(name, line));
      if (!found) return; // nothing to add, so Tab moves on as usual
      event.preventDefault();
      setLine(found);
    }
  }

  return (
    <div>
      <div className={styles.console}>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so it has to take focus */}
        <div ref={screen} className={styles.screen} role="log" aria-label="Output" tabIndex={0}>
          {typed.map(({ command, text, note }, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: it only ever grows
            <div key={i}>
              <code>
                [{host}]: PS&gt; <Command>{command}</Command>
              </code>
              <pre>
                <Printed text={text} help={/^\s*(help|man|get-help)\b/i.test(command)} />
              </pre>
              {note && <p>{note}</p>}
            </div>
          ))}
        </div>
        <form
          className={styles.line}
          onSubmit={(event) => {
            event.preventDefault();
            enter();
          }}
        >
          <label htmlFor={id}>
            [{host}]: PS&gt;<span className={parts.hidden}> Command</span>
          </label>
          <input
            id={id}
            value={line}
            onChange={({ target }) => setLine(target.value)}
            onKeyDown={keys}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-describedby={`${id}keys`}
          />
          <button type="submit">Run</button>
        </form>
      </div>
      <p id={`${id}keys`} className={styles.keys}>
        <span>Tab finishes a command, ↑ brings back the last line and Esc clears it.</span>
      </p>
    </div>
  );
}

const starts = (name: string, typed: string) =>
  name.toLowerCase().startsWith(typed.toLowerCase()) && name.toLowerCase() !== typed.toLowerCase();
