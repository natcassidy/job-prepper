import type { KeyboardEvent, ReactNode } from 'react';
import type { Curve, Socket, Spot } from './layout';
import styles from './scene.module.css';

/** Something in the picture that can be used, by mouse or by keyboard. */
export function Use({
  say,
  name,
  onUse,
  quiet = false,
  marks,
  children,
}: {
  say: string;
  name: string;
  onUse: () => void;
  quiet?: boolean; // no glow when it's pointed at
  marks?: Record<`data-${string}`, string>; // for finding it in the picture
  children: ReactNode;
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onUse();
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG can't hold a real button
    <g
      role="button"
      tabIndex={0}
      aria-label={name}
      data-say={say}
      {...marks}
      className={quiet ? styles.quiet : styles.use}
      onClick={(event) => {
        event.stopPropagation();
        onUse();
      }}
      onKeyDown={onKeyDown}
    >
      {children}
    </g>
  );
}

export function Led({ x, y, on, big = false }: Spot & { on: boolean; big?: boolean }) {
  return (
    <rect
      x={x - (big ? 6 : 4)}
      y={y - (big ? 3 : 2.5)}
      width={big ? 12 : 8}
      height={big ? 6 : 5}
      rx={1.5}
      className={on ? styles.lit : styles.dark}
    />
  );
}

/** An RJ45 socket, with its link light if it has one. */
export function Jack({
  x,
  y,
  led,
  flip = false,
  pale = false,
}: Spot & { led?: boolean | undefined; flip?: boolean; pale?: boolean }) {
  const turn = flip ? `rotate(180 ${x} ${y})` : undefined;
  return (
    <g>
      <rect
        x={x - 17}
        y={y - 15}
        width={34}
        height={30}
        rx={3}
        fill={pale ? '#e4e6e8' : '#0c0d0f'}
      />
      <rect
        x={x - 16.5}
        y={y - 14.5}
        width={33}
        height={29}
        rx={2.5}
        fill="none"
        stroke={pale ? '#b9bdc2' : '#4b5056'}
      />
      <g transform={turn}>
        <path
          d={`M${x - 9} ${y - 8}h18v13h-4v4h-10v-4h-4z`}
          fill={pale ? '#2b2e32' : '#000'}
          stroke={pale ? '#8b9096' : '#33373c'}
          strokeWidth={0.8}
        />
        <path
          d={`M${x - 6} ${y - 8}v4M${x - 3.6} ${y - 8}v4M${x - 1.2} ${y - 8}v4M${x + 1.2} ${y - 8}v4M${x + 3.6} ${y - 8}v4M${x + 6} ${y - 8}v4`}
          stroke="#c9a24a"
          strokeWidth={1}
        />
      </g>
      {led !== undefined && <Led x={x - 11} y={flip ? y + 11.5 : y - 11.5} on={led} />}
    </g>
  );
}

const angle = ({ x, y }: Spot) => (Math.atan2(y, x) * 180) / Math.PI - 90;

/** A plug that's in: the coloured boot, and the clip that holds it. */
export function Plug({ at, colour }: { at: Socket; colour: string }) {
  return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${angle(at.out)})`}>
      <rect x={-9} y={-9} width={18} height={18} rx={2} fill="#dfe5ea" stroke="#8d969e" />
      <rect x={-3.5} y={-9} width={7} height={9} rx={1} fill="#b9c2ca" />
      <path d="M-9 5h18l-3 17h-12z" fill={colour} stroke="#0005" />
      <path d="M-6 10h12M-5 14h10M-4.4 18h8.8" stroke="#0004" />
    </g>
  );
}

/** One that hangs loose, with its gold contacts showing. */
export function LoosePlug({ at, colour }: { at: Spot; colour: string }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <path d="M-6 -20h12l3 18h-18z" fill={colour} stroke="#0005" />
      <rect x={-9} y={-3} width={18} height={24} rx={2} fill="#e6ecf1" stroke="#7f8890" />
      <path
        d="M-6 12v8M-3.6 12v8M-1.2 12v8M1.2 12v8M3.6 12v8M6 12v8"
        stroke="#c9952a"
        strokeWidth={1.3}
      />
      <path d="M-3 -2h6l-1 11h-4z" fill="#c3ccd4" stroke="#7f8890" strokeWidth={0.7} />
    </g>
  );
}

export function Lead({
  curve,
  colour,
  faint,
  say,
}: {
  curve: Curve;
  colour: string;
  faint: boolean;
  say: string;
}) {
  return (
    <g className={faint ? styles.faint : undefined} data-say={say}>
      <path d={curve.d} className={styles.shadow} />
      <path
        d={curve.d}
        fill="none"
        stroke="#0007"
        strokeWidth={9.5}
        strokeLinecap="round"
        className={styles.sheath}
      />
      <path d={curve.d} fill="none" stroke={colour} strokeWidth={7.5} strokeLinecap="round" />
      <path
        d={curve.d}
        fill="none"
        stroke="#fff6"
        strokeWidth={2}
        strokeLinecap="round"
        transform="translate(-1.6 -1.2)"
      />
    </g>
  );
}

/** A small printed label, as from a label maker. */
export function Tape({
  x,
  y,
  children,
  size = 13,
  dark = false,
}: Spot & { children: string; size?: number; dark?: boolean }) {
  const w = children.length * size * 0.62 + size;
  return (
    <g>
      <rect
        x={x - w / 2}
        y={y - size * 0.8}
        width={w}
        height={size * 1.6}
        rx={2}
        fill={dark ? '#1a1c1f' : '#f7f7f2'}
        stroke={dark ? '#555a60' : '#0003'}
      />
      <text
        x={x}
        y={y + size * 0.36}
        textAnchor="middle"
        fontSize={size}
        fontWeight={600}
        fill={dark ? '#f1f2f3' : '#17181a'}
        className={styles.mono}
      >
        {children}
      </text>
    </g>
  );
}

/** What a device is called, under it. It's the easiest part to hit. */
export function Tag({ x, y, children }: Spot & { children: string }) {
  const w = children.length * 11.4 + 30;
  return (
    <g className={styles.tag}>
      <rect x={x - w / 2} y={y - 16} width={w} height={32} rx={16} />
      <text x={x} y={y + 6.5} textAnchor="middle" fontSize={18} fontWeight={600}>
        {children}
      </text>
    </g>
  );
}
