import { type PointerEvent, type ReactNode, useMemo, useRef } from 'react';
import { type Do, type Lab, visit } from '../../net/lab';
import { type HostId, names, site } from '../../net/net';
import { complete } from '../../net/windows';
import { Connections, Details, Ipv4 } from './Adapter';
import { Browser } from './Browser';
import { Dhcp, DnsManager } from './Consoles';
import styles from './screens.module.css';
import { Terminal } from './Terminal';

export type App = 'browser' | 'terminal' | 'network' | 'details' | 'ipv4' | 'dns' | 'dhcp';
export interface Open {
  app: App;
  x: number; // per cent of the desktop
  y: number;
  full?: boolean; // as big as the screen
}
/** What's open on one computer, the front one last. */
export type Windows = Open[];

const apps: Record<App, { title: string; w: number; h: number; x: number; y: number }> = {
  browser: { title: 'Browser', w: 73, h: 46, x: 25, y: 3 },
  terminal: { title: 'Windows PowerShell', w: 95, h: 56, x: 2, y: 38 },
  network: { title: 'Network Connections', w: 70, h: 32, x: 6, y: 8 },
  details: { title: 'Network Connection Details', w: 72, h: 40, x: 14, y: 16 },
  ipv4: {
    title: 'Internet Protocol Version 4 (TCP/IPv4) Properties',
    w: 74,
    h: 62,
    x: 16,
    y: 10,
  },
  dns: { title: 'DNS Manager', w: 97, h: 62, x: 1.5, y: 2 },
  dhcp: { title: 'DHCP', w: 97, h: 66, x: 1.5, y: 2 },
};

export const atFirst: Windows = [
  { app: 'browser', x: apps.browser.x, y: apps.browser.y },
  { app: 'terminal', x: apps.terminal.x, y: apps.terminal.y },
];

export function Desktop({
  on,
  lab,
  windows,
  onWindows,
  onDo,
}: {
  on: HostId;
  lab: Lab;
  windows: Windows;
  onWindows: (windows: Windows) => void;
  onDo: (action: Do) => void;
}) {
  const { net, said } = lab;
  const area = useRef<HTMLDivElement>(null);
  // The page is always what it would be now, as on the screens in the rooms.
  const address = lab.pages[on]?.address ?? site;
  const page = useMemo(() => visit(structuredClone(net), on, address), [net, on, address]);

  // Always in the same order on the page. Moving one to the end while the mouse is down on it would
  // lose the click, so what's in front is only a matter of zIndex.
  const inOrder = windows.toSorted((a, b) => a.app.localeCompare(b.app));

  const front = (app: App) => {
    if (windows.at(-1)?.app === app) return;
    const { x, y } = apps[app];
    const it = windows.find((each) => each.app === app) ?? { app, x, y };
    onWindows([...windows.filter((each) => each.app !== app), it]);
  };
  const close = (app: App) => {
    onDo({ do: 'put away' });
    onWindows(windows.filter((each) => each.app !== app));
  };

  const inside: Record<App, () => ReactNode> = {
    browser: () => <Browser page={page} onGo={(to) => onDo({ do: 'browse', on, to })} />,
    terminal: () => (
      <Terminal
        name={names[on]}
        head={
          'Windows PowerShell\nCopyright (C) Microsoft Corporation. All rights reserved.\n\nType help to see what works here. Tab finishes a word.'
        }
        prompt="PS C:\> "
        lines={lab.typed[on] ?? []}
        onLine={(line) => onDo({ do: 'type', on, line, prompt: 'PS C:\\> ' })}
        onClear={() => onDo({ do: 'clear', on })}
        onTab={complete}
      />
    ),
    network: () => <Connections net={net} on={on} onOpen={front} />,
    details: () => <Details net={net} on={on} />,
    ipv4: () => (
      <Ipv4 net={net} on={on} said={said} onChange={onDo} onClose={() => close('ipv4')} />
    ),
    dns: () => <DnsManager net={net} said={said} onChange={onDo} />,
    dhcp: () => <Dhcp net={net} said={said} onChange={onDo} />,
  };

  const bar: App[] = [
    'browser',
    'terminal',
    'network',
    ...(on === 'dns01' ? (['dns', 'dhcp'] as const) : []),
  ];

  return (
    <div className={styles.desktop}>
      <div className={styles.area} ref={area}>
        <p className={styles.host}>
          <strong>{names[on]}</strong>
          {on === 'dns01' || on === 'lms01' ? 'Windows Server' : 'Windows'}
        </p>
        {inOrder.map((each) => (
          <Window
            key={each.app}
            {...each}
            order={windows.indexOf(each)}
            front={each === windows.at(-1)}
            area={area}
            onFront={() => front(each.app)}
            onClose={() => close(each.app)}
            onSize={() =>
              onWindows(
                windows.map((other) =>
                  other.app === each.app ? { ...other, full: !other.full } : other,
                ),
              )
            }
            onMove={(x, y) =>
              onWindows(
                windows.map((other) => (other.app === each.app ? { ...other, x, y } : other)),
              )
            }
          >
            {inside[each.app]()}
          </Window>
        ))}
      </div>
      <div className={styles.taskbar} role="toolbar" aria-label="Taskbar">
        {bar.map((app) => (
          <button
            key={app}
            type="button"
            className={styles.task}
            data-open={windows.some((each) => each.app === app) ? '' : undefined}
            onClick={() => front(app)}
          >
            <Picture app={app} />
            {{
              browser: 'Browser',
              terminal: 'PowerShell',
              network: 'Network',
              dns: 'DNS',
              dhcp: 'DHCP',
            }[app as 'dns'] ?? app}
          </button>
        ))}
      </div>
    </div>
  );
}

function Window({
  app,
  x,
  y,
  full = false,
  order,
  front,
  area,
  onFront,
  onClose,
  onSize,
  onMove,
  children,
}: Open & {
  order: number;
  front: boolean;
  area: React.RefObject<HTMLDivElement | null>;
  onFront: () => void;
  onClose: () => void;
  onSize: () => void;
  onMove: (x: number, y: number) => void;
  children: ReactNode;
}) {
  const { title, w, h } = apps[app];
  const from = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const drag = (event: PointerEvent) => {
    const box = area.current?.getBoundingClientRect();
    if (!from.current || !box) return;
    const keep = (value: number, high: number) => Math.min(Math.max(value, 0), high);
    onMove(
      keep(from.current.x + ((event.clientX - from.current.px) / box.width) * 100, 92),
      keep(from.current.y + ((event.clientY - from.current.py) / box.height) * 100, 92),
    );
  };
  return (
    <section
      className={styles.window}
      aria-label={title}
      data-front={front ? '' : undefined}
      style={
        full
          ? { inset: 0, zIndex: order }
          : { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, zIndex: order }
      }
      onPointerDownCapture={front ? undefined : onFront}
      onFocusCapture={front ? undefined : onFront}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a double click is a short cut for the button in it */}
      <header
        className={styles.title}
        onPointerDown={(event) => {
          if (full || (event.target as Element).closest('button')) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          from.current = { px: event.clientX, py: event.clientY, x, y };
        }}
        onDoubleClick={(event) => {
          if (!(event.target as Element).closest('button')) onSize();
        }}
        onPointerMove={drag}
        onPointerUp={() => {
          from.current = null;
        }}
      >
        <Picture app={app} />
        <h2>{title}</h2>
        <button
          type="button"
          className={styles.sizeWindow}
          aria-label={`${full ? 'Restore' : 'Maximize'} ${title}`}
          onClick={onSize}
        >
          {full ? '❐' : '☐'}
        </button>
        <button
          type="button"
          className={styles.shutWindow}
          aria-label={`Close ${title}`}
          onClick={onClose}
        >
          ✕
        </button>
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  );
}

function Picture({ app }: { app: App }) {
  const draw = {
    browser: (
      <g fill="none" stroke="#2d8fd5" strokeWidth={2}>
        <circle cx={10} cy={10} r={8} fill="#d7ecfa" />
        <path d="M2 10h16M10 2c-6 5-6 11 0 16M10 2c6 5 6 11 0 16" />
      </g>
    ),
    terminal: (
      <g>
        <rect x={1} y={2} width={18} height={16} rx={2} fill="#1b3a6b" />
        <path d="M4.500 6l4 4-4 4M10 14.500h5" fill="none" stroke="#fff" strokeWidth={2} />
      </g>
    ),
    dns: (
      <g>
        <rect x={2} y={2} width={16} height={16} rx={2} fill="#8a6d3b" />
        <path d="M5 6h10M5 10h7M5 14h9" stroke="#fff" strokeWidth={2} />
      </g>
    ),
    dhcp: (
      <g>
        <rect x={2} y={2} width={16} height={16} rx={2} fill="#3e7d57" />
        <path
          d="M6 5v10M10 5v10M14 5v10"
          stroke="#fff"
          strokeWidth={2}
          strokeDasharray="2.500 1.500"
        />
      </g>
    ),
    network: (
      <g>
        <rect x={7} y={2} width={11} height={8} rx={1} fill="#3a78b8" />
        <rect x={2} y={6} width={11} height={8} rx={1} fill="#7cb8ee" stroke="#1d3f63" />
        <path d="M7.500 14v4M3 18h9" stroke="#1d3f63" strokeWidth={1.6} />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 20 20" width={18} height={18} aria-hidden="true">
      {draw[app === 'details' || app === 'ipv4' ? 'network' : app]}
    </svg>
  );
}
