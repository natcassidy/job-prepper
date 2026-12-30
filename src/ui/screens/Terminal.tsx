import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { Line } from '../../net/lab';
import styles from './screens.module.css';

/** A command line, for Windows and for the consoles. Up and down go through what was typed before. */
export function Terminal({
  name,
  head,
  prompt,
  lines,
  onLine,
  onClear,
  onTab,
  ask,
}: {
  name: string;
  head: string;
  prompt: string;
  lines: Line[];
  onLine: (line: string) => void;
  onClear: () => void;
  onTab?: (line: string) => string;
  ask?: (line: string) => string; // what `?` lists, without running anything
}) {
  const [text, setText] = useState('');
  const [back, setBack] = useState(0);
  const [asked, setAsked] = useState<{ line: string; says: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const before = lines.flatMap(({ command }) => (command.trim() ? [command] : []));

  // biome-ignore lint/correctness/useExhaustiveDependencies: it follows whatever was printed last
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [lines.length, asked]);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);

  const run = (line: string) => {
    setText('');
    setBack(0);
    setAsked(null);
    if (/^\s*(cls|clear|clear-host)\s*$/i.test(line)) onClear();
    else onLine(line);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') run(text);
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next = Math.min(before.length, Math.max(0, back + (event.key === 'ArrowUp' ? 1 : -1)));
      setBack(next);
      setText(next === 0 ? '' : (before.at(-next) ?? ''));
    } else if (event.key === 'Tab' && !event.shiftKey && onTab && text.trim()) {
      event.preventDefault();
      setText(onTab(text));
    } else if (event.key === '?' && ask) {
      event.preventDefault();
      setAsked({ line: text, says: ask(text) });
    } else if (event.ctrlKey && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      onClear();
    } else if (event.ctrlKey && event.key.toLowerCase() === 'z' && ask) {
      event.preventDefault();
      run('end');
    } else if (event.ctrlKey && event.key.toLowerCase() === 'c') {
      setText('');
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a click anywhere in it goes to the prompt, as in a real one
    // biome-ignore lint/a11y/useKeyWithClickEvents: the prompt is right there for the keyboard
    <div
      className={styles.terminal}
      data-wide={ask ? '' : undefined} // a switch's tables fit, and Windows' lines wrap
      onClick={() => {
        if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true });
      }}
    >
      <div role="log" aria-label={`Output of ${name}`}>
        <pre className={styles.dim}>{head}</pre>
        {lines.map((line, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are only ever added at the end
          <div key={i}>
            {!line.self && (
              <pre>
                <span className={styles.prompt}>{line.prompt}</span>
                {line.command}
              </pre>
            )}
            {line.text && <pre className={line.self ? styles.event : undefined}>{line.text}</pre>}
            {line.note && <p className={styles.note}>{line.note}</p>}
          </div>
        ))}
        {asked && (
          <pre>
            <span className={styles.prompt}>{prompt}</span>
            {`${asked.line}?\n${asked.says}`}
          </pre>
        )}
      </div>
      <div className={styles.typing}>
        <span className={styles.prompt} aria-hidden="true">
          {prompt}
        </span>
        <input
          ref={input}
          className={styles.command}
          aria-label={`Type a command on ${name}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      <div ref={end} />
    </div>
  );
}
