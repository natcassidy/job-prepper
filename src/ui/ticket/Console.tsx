import { useId, useLayoutEffect, useRef, useState } from 'react';
import { fact } from '../../engine/learn';
import { readings } from '../../engine/read';
import { type Entry, idle, nearly } from '../../engine/run';
import { complete } from '../../world/complete';
import parts from '../parts/parts.module.css';
import { Rang } from '../shift/Rang';
import { Took } from './ClassClock';
import { Command } from './Command';
import styles from './Console.module.css';
import { usePlaying } from './context';
import { highlights } from './Findings';
import { Printed } from './Printed';
import { isPointed } from './Reading';
import proved from './ticket.module.css';

type Typed = { entry: Entry; at: number; on: string; command: string };

/** The console: one computer at a time, with everything typed on it. */
export function Console() {
  const { ticket, run, send, on, moveTo, line, setLine, wide, inShift, toReading } = usePlaying();
  const [from, setFrom] = useState(0); // `cls` hides everything before this
  const [back, setBack] = useState(0); // how far back in the history
  const tab = useRef<{ options: string[]; at: number } | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [more, setMore] = useState(false); // there's output below what can be seen
  const id = useId();

  const typed: Typed[] = run.log.flatMap((entry, at) =>
    entry.event.do === 'act' && entry.event.typed && entry.event.action.do === 'run'
      ? [{ entry, at, on: entry.event.action.on, command: entry.event.action.command }]
      : [],
  );
  const here = typed.filter((each) => each.on === on && each.at >= from);
  const last = typed.at(-1);
  const newest = last && last.at === run.log.length - 1 && last.on === on ? last.entry : null;
  const asks = !!newest && !!last && readings(ticket, run, last.at).length > 0;
  const changed = run.fixes.at(-1);
  const nothing = !!changed && changed.entry === last?.at && idle(run, changed);
  const near = run.round !== 'solo' && nearly(ticket, run);
  const part = near && near.done > 0 ? near : undefined;
  const machines = Object.entries(run.world.machines ?? {}).filter(([, each]) => !each.appliance);
  const host = run.world.machines?.[on]?.host;

  // biome-ignore lint/correctness/useExhaustiveDependencies: new output, new place to scroll to
  useLayoutEffect(() => {
    const box = screen.current;
    const latest = box?.lastElementChild as HTMLElement | null;
    // To the end, unless the last answer is longer than the window. Then to where it starts.
    if (box && latest) box.scrollTop = latest.offsetTop - 8;
    lookBelow();
    if (document.activeElement === input.current) {
      input.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [run.log.length, on]);

  function lookBelow() {
    const box = screen.current;
    setMore(!!box && box.scrollHeight - box.scrollTop - box.clientHeight > 12);
  }

  function write(text: string) {
    setLine(text);
    tab.current = null;
  }

  function enter() {
    const command = line.trim();
    write('');
    setBack(0);
    if (!command) return;
    if (/^(cls|clear|clear-host)$/i.test(command)) setFrom(run.log.length);
    else send({ do: 'act', action: { do: 'run', on, command }, typed: true });
  }

  function keys(event: React.KeyboardEvent<HTMLInputElement>) {
    const plain = !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
    if (!plain) return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const to = Math.max(0, Math.min(typed.length, back + (event.key === 'ArrowUp' ? 1 : -1)));
      setBack(to);
      write(to ? (typed.at(-to)?.command ?? '') : '');
    } else if (event.key === 'Escape') {
      write('');
      setBack(0);
    } else if (event.key === 'Tab') {
      const { options, at } = tab.current ?? { options: complete(run.world, on, line), at: -1 };
      const found = options[(at + 1) % options.length];
      if (!found) return; // nothing to add, so Tab moves on as usual
      event.preventDefault();
      setLine(found);
      tab.current = options.length > 1 ? { options, at: (at + 1) % options.length } : null;
    }
  }

  return (
    <div>
      <div className={styles.console}>
        <div className={styles.head}>
          <label htmlFor={`${id}on`}>Computer</label>
          <select id={`${id}on`} value={on} onChange={({ target }) => moveTo(target.value)}>
            {machines.map(([key, machine]) => (
              <option key={key} value={key}>
                {machine.label}
              </option>
            ))}
          </select>
        </div>
        <div
          ref={screen}
          className={styles.screen}
          role="log"
          aria-label="Output"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so it has to take focus
          tabIndex={0}
          onScroll={lookBelow}
        >
          {here.map(({ entry, at, command }) => (
            <div key={at}>
              <code>
                [{host}]: PS&gt; <Command>{command}</Command>
              </code>
              <pre>
                <Printed
                  text={text(entry)}
                  help={/^\s*(help|man|get-help|get-command|gcm)\b/i.test(command)}
                  marks={
                    isPointed(run.log, at)
                      ? entry.shown.flatMap((shown) => highlights(ticket, shown))
                      : []
                  }
                />
              </pre>
              {entry.reply.is === 'held' && (
                <p>
                  That would change something, so it hasn’t run. What do you think is wrong first?
                  Name the cause, and you can run it from Fix.
                </p>
              )}
              {entry.shown[0]?.note && <p>{entry.shown[0].note}</p>}
            </div>
          ))}
        </div>
        {more && (
          <button
            type="button"
            className={styles.more}
            onClick={() => {
              const box = screen.current;
              if (box) box.scrollTop += box.clientHeight - 24;
            }}
          >
            More below
          </button>
        )}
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
            ref={input}
            id={id}
            data-focus="console"
            value={line}
            onChange={({ target }) => write(target.value)}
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
      <div className={proved.proved} role="status">
        {asks && wide && (
          <p>
            <button type="button" className={parts.quietButton} onClick={toReading}>
              What does that tell you?
            </button>{' '}
            Answer beside the console.
          </p>
        )}
        {newest && 'fresh' in newest.reply && newest.reply.fresh.length > 0 && (
          <p>
            <b>In your notes now:</b>{' '}
            {newest.reply.fresh.map((each) => fact(ticket, each).note).join('. ')}.
          </p>
        )}
        {newest?.reply.is === 'fixed' && (
          <p>
            {nothing
              ? 'It ran, and nothing is different now.'
              : part
                ? `That’s changed. It’s ${part.done} of the ${part.fix.actions.length} commands that “${part.fix.label}” takes.`
                : `That’s changed. To see whether it worked, use “Did it work?” ${run.stage === 'fix' ? 'higher up' : 'in Fix'}.`}
          </p>
        )}
        {newest && inShift && (
          <>
            <Took entry={newest} />
            <Rang here={ticket} entry={newest} />
          </>
        )}
      </div>
      <p id={`${id}keys`} className={styles.keys}>
        Type help to see the commands.{' '}
        <span>Tab finishes a word, ↑ brings back the last line and Esc clears it.</span>
      </p>
    </div>
  );
}

function text(entry: Entry): string {
  return entry.shown
    .map(({ show }) => (show.as === 'terminal' ? show.text.replace(/\s+$/, '') : ''))
    .join('\n');
}
