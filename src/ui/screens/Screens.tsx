import { complete, help, prompt } from '../../net/ios';
import type { Do, Lab } from '../../net/lab';
import { type DeviceId, isHost, names } from '../../net/net';
import { Firewall } from './Consoles';
import { atFirst, Desktop, type Windows } from './Desktop';
import styles from './screens.module.css';
import { Terminal } from './Terminal';

/** Everything that's been opened, as tabs: a computer's screen, a console, a web page. */
export function Screens({
  lab,
  open,
  at,
  windows,
  onWindows,
  onPick,
  onClose,
  onDo,
}: {
  lab: Lab;
  open: DeviceId[];
  at: DeviceId;
  windows: Partial<Record<DeviceId, Windows>>;
  onWindows: (device: DeviceId, windows: Windows) => void;
  onPick: (device: DeviceId) => void;
  onClose: (device: DeviceId) => void;
  onDo: (action: Do) => void;
}) {
  return (
    <div className={styles.screens}>
      <nav className={styles.tabs} aria-label="Open screens">
        {open.map((device) => (
          <span key={device} data-at={device === at ? '' : undefined}>
            <button
              type="button"
              className={styles.tab}
              data-at={device === at ? '' : undefined}
              aria-pressed={device === at}
              onClick={() => onPick(device)}
            >
              {names[device]}
            </button>
            <button
              type="button"
              className={`${styles.tab} ${styles.shut}`}
              aria-label={`Close ${names[device]}`}
              onClick={() => onClose(device)}
            >
              ✕
            </button>
          </span>
        ))}
      </nav>
      <div className={styles.monitor} key={at}>
        {isHost(at) ? (
          <Desktop
            on={at}
            lab={lab}
            windows={windows[at] ?? atFirst}
            onWindows={(next) => onWindows(at, next)}
            onDo={onDo}
          />
        ) : at === 'fw01' ? (
          <Firewall net={lab.net} said={lab.said} onChange={onDo} />
        ) : (
          <Terminal
            name={at}
            head={`Connected to ${at} over the console cable: 9600 baud, 8N1.\nType ? at any time to see what can come next. Tab finishes a word.\n`}
            prompt={prompt(at, lab.cli[at])}
            lines={lab.typed[at] ?? []}
            onLine={(line) => onDo({ do: 'type', on: at, line, prompt: prompt(at, lab.cli[at]) })}
            onClear={() => onDo({ do: 'clear', on: at })}
            onTab={(line) => complete(lab.net, at, lab.cli[at], line)}
            ask={(line) => help(lab.net, at, lab.cli[at], line)}
          />
        )}
      </div>
    </div>
  );
}
