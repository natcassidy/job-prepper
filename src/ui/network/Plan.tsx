import type { ReactNode } from 'react';
import { type DeviceId, desks } from '../../network/net';
import { type Mark, marks, names, type Play } from '../../network/play';
import { Icon, type IconName } from '../parts/Icon';
import parts from '../parts/parts.module.css';
import { useMedia } from '../parts/useMedia';
import styles from './Network.module.css';

export const kinds: Record<DeviceId, string> = {
  teach: 'Teaching PC',
  student: 'Student PC',
  dana: 'Dana’s laptop',
  sw01: 'Switch',
  rt01: 'Router',
  fw01: 'Firewall',
  dns01: 'DNS and DHCP',
  lms01: 'Learning site',
};

type Place = [x: number, y: number];
interface Layout {
  devices: Record<DeviceId, Place>;
  zones: { name: string; at: [x: number, y: number, wide: number, tall: number] }[];
}

const wide: Layout = {
  devices: {
    teach: [10.5, 23],
    student: [10.5, 47.5],
    dana: [10.5, 82],
    sw01: [33, 50],
    rt01: [54, 50],
    fw01: [74, 50],
    dns01: [90.5, 24],
    lms01: [90.5, 78],
  },
  zones: [
    { name: 'Room 12', at: [1, 2.5, 19, 58] },
    { name: 'Staff room', at: [1, 63, 19, 34.5] },
    { name: 'Cupboard', at: [23.5, 2.5, 40, 95] },
    { name: 'Server room', at: [65.5, 2.5, 33.5, 95] },
  ],
};

/** On a phone, everything runs down the screen. */
const tall: Layout = {
  devices: {
    teach: [17, 15],
    student: [50, 15],
    dana: [83.5, 15],
    sw01: [50, 37],
    rt01: [50, 53],
    fw01: [50, 71.5],
    dns01: [25.5, 90],
    lms01: [74.5, 90],
  },
  zones: [
    { name: 'Room 12', at: [1, 1, 65, 26] },
    { name: 'Staff room', at: [68, 1, 31, 26] },
    { name: 'Cupboard', at: [1, 29, 98, 32] },
    { name: 'Server room', at: [1, 63.5, 98, 35.5] },
  ],
};

/** Three stand side by side on a phone, so their words go below the drawing. */
const isDesk = (device: DeviceId) => desks.some((each) => each === device);

const cables: [DeviceId, DeviceId][] = [
  ['teach', 'sw01'],
  ['student', 'sw01'],
  ['dana', 'sw01'],
  ['sw01', 'rt01'],
  ['rt01', 'fw01'],
  ['fw01', 'dns01'],
  ['fw01', 'lms01'],
];

const says: Record<Mark, { words: string; icon?: IconName }> = {
  here: { words: 'From here' },
  stuck: { words: 'Couldn’t send', icon: 'broken' },
  answered: { words: 'Answered', icon: 'working' },
  silent: { words: 'No answer', icon: 'broken' },
  partly: { words: 'Answered in part', icon: 'broken' },
  passed: { words: 'Passed it on' },
  unknown: { words: 'Not tested' },
};

/**
 * The network as it's meant to be, which is all that a plan at work can tell you. What's been proven
 * is drawn on top: the thick cable runs as far as the learner's own tests got.
 */
export function Plan(props: {
  play: Play;
  chosen: DeviceId | null;
  open: (device: DeviceId) => void;
}) {
  const { play, chosen, open } = props;
  const narrow = useMedia('(max-width: 999px)');
  const { devices, zones } = narrow ? tall : wide;
  const { from, marks: found, partly, live } = marks(play);
  const isLive = (a: DeviceId, b: DeviceId) =>
    live.some(([one, two]) => (one === a && two === b) || (one === b && two === a));
  const line = ([x1, y1]: Place, [x2, y2]: Place) =>
    narrow
      ? `M${x1} ${y1}C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`
      : `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;

  return (
    <figure className={styles.plan}>
      <div className={styles.scene}>
        {zones.map(({ name, at: [left, top, width, height] }) => (
          <div
            key={name}
            className={styles.zone}
            style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
          >
            {name}
          </div>
        ))}
        <svg
          className={styles.wires}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {cables.map(([a, b]) => (
            <path
              key={`${a}-${b}`}
              className={isLive(a, b) ? styles.live : undefined}
              d={line(devices[a], devices[b])}
            />
          ))}
        </svg>
        {(Object.keys(devices) as DeviceId[]).map((device) => {
          const mark = found[device] ?? 'unknown';
          const { icon, words } = says[mark];
          const [x, y] = devices[device];
          return (
            <button
              key={device}
              type="button"
              className={styles.device}
              data-tall={narrow && isDesk(device)}
              style={{ left: `${x}%`, top: `${y}%` }}
              data-mark={mark}
              aria-pressed={device === chosen}
              onClick={() => open(device)}
            >
              <span className={styles.art}>
                <Art device={device} />
              </span>
              <span className={styles.name}>{names[device]}</span>
              <span className={styles.kind}>{kinds[device]}</span>
              <span className={styles.mark}>
                {icon && <Icon name={icon} />}
                {partly[device] ?? words}
              </span>
            </button>
          );
        })}
      </div>
      <figcaption>
        <span className={parts.hidden}>
          The plan: the three computers go to the switch, the switch to the router, the router to
          the firewall, and the firewall to the two servers.{' '}
        </span>
        {from
          ? `The thick line is how far your tests from ${names[from]} got. A change clears it, because it may not be true any more.`
          : 'This is the plan, as it’s meant to be. It can’t tell you what’s wrong. As you test, it shows how far you got.'}
      </figcaption>
    </figure>
  );
}

/** Flat drawings, a bit like the signs on a real plan. */
function Art({ device }: { device: DeviceId }): ReactNode {
  switch (device) {
    case 'teach':
    case 'student':
      return (
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <rect x="8" y="3" width="36" height="25" rx="2" />
          <path d="M26 28v7M17 36h18" />
          <rect x="49" y="8" width="10" height="28" rx="2" />
        </svg>
      );
    case 'dana':
      return (
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <rect x="13" y="3" width="38" height="25" rx="2" />
          <path d="M6 32h52l-4 5H10z" />
        </svg>
      );
    case 'sw01':
      return (
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <rect x="2" y="10" width="60" height="20" rx="3" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path key={i} d={`M${7 + i * 6.6} 23v-5h4v5z`} />
          ))}
        </svg>
      );
    case 'rt01':
      return (
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <circle cx="32" cy="20" r="17" />
          <path d="M20 16h11m-4-4 4 4-4 4M44 25H33m4-4-4 4 4 4" />
        </svg>
      );
    case 'fw01':
      return (
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <rect x="10" y="4" width="44" height="32" rx="2" />
          <path d="M10 15h44M10 25.500h44M25 4v11M40 4v11M18 15v10.500M32 15v10.500M46 15v10.500M25 25.500V36M40 25.500V36" />
        </svg>
      );
    case 'dns01':
    case 'lms01':
      return (
        <svg viewBox="0 0 64 40" aria-hidden="true">
          <rect x="12" y="3" width="40" height="15" rx="2" />
          <rect x="12" y="21" width="40" height="15" rx="2" />
          <path d="M18 10.500h12M18 28.500h12" />
          <circle cx="45" cy="10.500" r="1.500" />
          <circle cx="45" cy="28.500" r="1.500" />
        </svg>
      );
  }
}
