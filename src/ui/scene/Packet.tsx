import { useEffect, useRef, useState } from 'react';
import type { Wire } from '../../net/flow';
import type { Net } from '../../net/net';
import { curve, inWall, type Spot, socketAt } from './layout';
import type { Step } from './packet';
import styles from './scene.module.css';

/** The drawn line of one stretch, and whether it's followed backwards. */
function lineOf(net: Net, wire: Wire): { d: string; back: boolean } | undefined {
  if (!wire.cable) {
    const port = wire.from.port;
    return { d: inWall(port), back: wire.from.device === 'patch' };
  }
  const cable = net.cables[wire.cable];
  if (!cable) return undefined;
  const [first] = cable.ends;
  const back = first?.device !== wire.from.device || first.port !== wire.from.port;
  return { d: curve(cable, wire.cable).d, back };
}

interface Track {
  length: number;
  at: (distance: number) => Spot;
  tag: (distance: number) => number | undefined;
}

/** All the stretches as one line, with the short jump through each switch in between. */
function trackOf(net: Net, wires: Wire[]): Track {
  const parts = wires.flatMap((wire) => {
    const line = lineOf(net, wire);
    if (!line) return [];
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', line.d);
    return [{ path, back: line.back, length: path.getTotalLength(), vlan: wire.vlan }];
  });
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const find = (distance: number) => {
    let left = distance;
    for (const part of parts) {
      if (left <= part.length) return { part, left };
      left -= part.length;
    }
    const part = parts.at(-1);
    return part && { part, left: part.length };
  };
  return {
    length,
    at: (distance) => {
      const found = find(distance);
      if (!found) return socketAt({ device: 'teach', port: '1' });
      const { part, left } = found;
      const { x, y } = part.path.getPointAtLength(part.back ? part.length - left : left);
      return { x, y };
    },
    tag: (distance) => find(distance)?.part.vlan,
  };
}

const PACE = 900; // units of the picture in a second

/** A packet on its way, along the real cables. It moves once for each step. */
export function Packet({ net, step, onDone }: { net: Net; step: Step; onDone: () => void }) {
  const [spots, setSpots] = useState<(Spot & { tag?: number | undefined })[]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  // Only a new step moves it. The network can change while it's on its way.
  const drawn = useRef(net);
  drawn.current = net;

  useEffect(() => {
    const tracks = step.paths.map((wires) => trackOf(drawn.current, wires));
    if (tracks.length === 0) setSpots([socketAt(step.where)]); // it stays where it was stopped
    const longest = Math.max(0, ...tracks.map(({ length }) => length));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const place = (distance: number) =>
      tracks.length > 0 &&
      setSpots(
        tracks.map(({ at, tag, length }) => {
          const here = Math.min(distance, length);
          return { ...at(here), tag: tag(here) };
        }),
      );
    if (still || longest === 0) {
      place(longest);
      const wait = setTimeout(() => done.current(), 1400);
      return () => clearTimeout(wait);
    }
    let frame = 0;
    let began: number | undefined;
    const move = (now: number) => {
      began ??= now;
      const distance = ((now - began) / 1000) * Math.max(PACE, longest / 2.6);
      place(distance);
      if (distance < longest) frame = requestAnimationFrame(move);
      else done.current();
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: the words beside it say the same, and it never takes the focus
    <g
      aria-hidden="true"
      className={step.stop ? styles.lost : step.reply ? styles.answer : styles.packet}
    >
      {spots.map(({ x, y, tag }, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: each is one branch of a broadcast, in a fixed order
        <g key={i} transform={`translate(${x} ${y}) scale(1.5)`}>
          <circle r={30} className={styles.halo} />
          <rect x={-19} y={-13} width={38} height={26} rx={4} />
          <path d="M-19 -9L0 5L19 -9" fill="none" />
          {tag && (
            <g transform="translate(0 -30)">
              <rect x={-37} y={-12} width={74} height={23} rx={4} className={styles.vlan} />
              <text
                y={5}
                textAnchor="middle"
                fontSize={15}
                fontWeight={700}
                className={styles.vlanText}
              >
                VLAN {tag}
              </text>
            </g>
          )}
        </g>
      ))}
    </g>
  );
}
