import {
  type FocusEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cableIn, lit } from '../../net/flow';
import { type Change, type Page, visit } from '../../net/lab';
import {
  type DeviceId,
  desks,
  type End,
  isPassive,
  type Net,
  nic,
  panel,
  site,
  socketName,
  walls,
} from '../../net/net';
import { type Box, curve, inWall, looseAt, type Spot, socketAt, world } from './layout';
import { Packet } from './Packet';
import type { Step } from './packet';
import { Lead, LoosePlug, Plug, Tape, Use } from './parts';
import { Frame, Gear } from './Rack';
import { Building, Computer, Plates } from './Rooms';
import styles from './scene.module.css';

/** One end of a cable, in the hand. */
export interface Hand {
  cable: string;
  side: 0 | 1;
}

const sockets: End[] = [
  ...desks.map(nic),
  ...walls.map((port): End => ({ device: 'wall', port })),
  ...panel.map((port): End => ({ device: 'patch', port })),
  ...Array.from({ length: 24 }, (_, i): End => ({ device: 'sw01', port: String(i + 1) })),
  ...['0', '1', '2'].map((port): End => ({ device: 'rt01', port })),
  ...['1', '2', '3'].map((port): End => ({ device: 'fw01', port })),
  nic('dns01'),
  nic('lms01'),
];

const key = ({ device, port }: End) => `${device} ${port}`;

const SOFT = 420;
const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Moves the camera to where it should look, and lets a trackpad or a mouse move it as well. */
function useCamera(target: Box, onMoved: () => void) {
  const [box, setBox] = useState(target);
  const now = useRef(box);
  now.current = box;
  const svg = useRef<SVGSVGElement>(null);
  const moved = useRef(onMoved);
  moved.current = onMoved;

  useEffect(() => {
    const from = now.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setBox(target);
      return;
    }
    let frame = 0;
    let began: number | undefined;
    const move = (time: number) => {
      began ??= time;
      const t = Math.min(1, (time - began) / SOFT);
      const mix = (a: number, b: number) => a + (b - a) * smooth(t);
      setBox({
        x: mix(from.x, target.x),
        y: mix(from.y, target.y),
        w: mix(from.w, target.w),
        h: mix(from.h, target.h),
      });
      if (t < 1) frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  /** By this many pixels on the screen. */
  const pan = useCallback((dx: number, dy: number) => {
    const bounds = svg.current?.getBoundingClientRect();
    if (!bounds) return;
    moved.current();
    setBox(({ x, y, w, h }) => {
      const scale = Math.max(w / bounds.width, h / bounds.height);
      return {
        x: keep(x + dx * scale, world.x - w / 3, world.x + world.w - (w * 2) / 3),
        y: keep(y + dy * scale, world.y - h / 3, world.y + world.h - (h * 2) / 3),
        w,
        h,
      };
    });
  }, []);

  useEffect(() => {
    const it = svg.current;
    if (!it) return;
    // Two fingers move the picture and a pinch zooms, as everywhere else on a Mac.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { x, y, w, h } = now.current;
      if (event.ctrlKey || event.metaKey) {
        moved.current();
        const turn = keep(event.deltaY, -30, 30); // one notch of a mouse wheel counts for 100
        const by = keep(Math.exp(turn * 0.01), 240 / w, world.w / w);
        const point = pointIn(it, event);
        setBox({
          x: point.x - (point.x - x) * by,
          y: point.y - (point.y - y) * by,
          w: w * by,
          h: h * by,
        });
        return;
      }
      pan(event.deltaX, event.deltaY);
    };
    it.addEventListener('wheel', onWheel, { passive: false });
    return () => it.removeEventListener('wheel', onWheel);
  }, [pan]);

  return { svg, box, pan };
}

const keep = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), Math.max(low, high));

function pointIn(svg: SVGSVGElement, { clientX, clientY }: { clientX: number; clientY: number }) {
  const matrix = svg.getScreenCTM();
  return matrix
    ? new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    : new DOMPoint(0, 0);
}

/** What a socket shows, in words: only what somebody standing there could see. */
function sight(net: Net, end: End): string {
  const name = socketName(end);
  // A device's own name keeps its small letters.
  const title = /^\w+\d\d /.test(name) ? name : `${name[0]?.toUpperCase()}${name.slice(1)}`;
  const [, cable] = cableIn(net, end) ?? [];
  const light = isPassive(end.device)
    ? 'No lights here: this only joins two cables.'
    : lit(net, end)
      ? 'The link light is on.'
      : 'The link light is off.';
  return cable
    ? `${title}, with cable ${cable.label}. ${light} Click to pull it out.`
    : `${title}. Nothing is plugged in. ${isPassive(end.device) ? '' : light}`;
}

export function Scene({
  net,
  look,
  hand,
  step,
  onHand,
  onChange,
  onOpen,
  onSay,
  onArrive,
  onMoved,
  onLost,
}: {
  net: Net;
  look: Box;
  hand: Hand | null;
  step: Step | undefined;
  onHand: (hand: Hand | null) => void;
  onChange: (change: Change) => void;
  onOpen: (device: DeviceId) => void;
  onSay: (say: string) => void;
  onArrive: () => void;
  onMoved: () => void; // they moved the picture themselves
  onLost: () => void; // the keyboard has gone to something that isn't in view
}) {
  const { svg, box, pan } = useCamera(look, onMoved);
  const [held, setHeld] = useState<Spot | null>(null);
  const pages = useMemo(() => {
    const copy = structuredClone(net);
    return Object.fromEntries(desks.map((desk) => [desk, visit(copy, desk, site)])) as Record<
      (typeof desks)[number],
      Page
    >;
  }, [net]);

  const say = useCallback(
    (event: PointerEvent | FocusEvent) => {
      const on = event.target as Element;
      const at = on.closest(hand ? '[data-free]' : '[data-say]'); // with a cable, only sockets
      onSay(at?.getAttribute('data-say') ?? '');
    },
    [onSay, hand],
  );

  const drop = () => {
    onSay('');
    onHand(null);
    setHeld(null);
  };
  const plug = (end: End) => {
    if (!hand) return;
    onChange({ do: 'plug', cable: hand.cable, side: hand.side, end });
    drop();
  };
  const take = (cable: string, side: 0 | 1) => {
    onSay('');
    setHeld(null);
    onHand({ cable, side });
  };
  const pull = (end: End) => {
    const [id = '', cable] = cableIn(net, end) ?? [];
    if (!cable) return;
    onChange({ do: 'unplug', end });
    take(id, cable.ends[0]?.device === end.device && cable.ends[0].port === end.port ? 0 : 1);
  };

  // What had the focus is gone once a cable is out, or in. The focus goes with the cable.
  const last = useRef(hand);
  const drawn = useRef(net);
  drawn.current = net;
  const following = useRef(false);
  useEffect(() => {
    const it = hand ?? last.current;
    last.current = hand;
    if (!it || document.activeElement !== document.body) return;
    const end = drawn.current.cables[it.cable]?.ends[it.side];
    const mark = end ? key(end) : `loose ${it.cable} ${it.side}`;
    following.current = true;
    svg.current?.querySelector<SVGElement>(`[data-grab="${mark}"]`)?.focus({ preventScroll: true });
    following.current = false;
  }, [hand, svg]);

  // Dragging does what clicking twice does, and dragging anything else moves the picture.
  const press = useRef<{ x: number; y: number; grab: string | undefined; far: boolean } | null>(
    null,
  );
  const dragged = useRef(false); // so that letting go isn't a click as well
  const onDrag = (event: PointerEvent) => {
    const from = press.current;
    if (!from || hand) return;
    if (event.buttons !== 1) {
      press.current = null;
      return;
    }
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
    if (!from.far && Math.hypot(dx, dy) < 6) return;
    dragged.current = true;
    if (!from.grab) pan(-dx, -dy);
    else if (!from.far) {
      const [device = '', one = '', two = ''] = from.grab.split(' ');
      if (device === 'loose') take(one, two === '0' ? 0 : 1);
      else pull({ device, port: one } as End);
    }
    press.current = { ...from, x: event.clientX, y: event.clientY, far: true };
  };
  const onLetGo = (event: PointerEvent) => {
    const from = press.current;
    press.current = null;
    if (!from?.far || !from.grab || !hand) return;
    const over = document.elementFromPoint(event.clientX, event.clientY);
    const free = over?.closest('[data-free]')?.getAttribute('data-free')?.split(' ');
    if (free) plug({ device: free[0], port: free[1] } as End);
    else drop();
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a drawing can't be a fieldset
    <svg
      ref={svg}
      className={styles.scene}
      data-holding={hand ? '' : undefined}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      role="group"
      aria-label="The building: two rooms, and the rack in the server room"
      onPointerOver={say}
      onFocus={(event) => {
        say(event);
        // Tab goes to whatever is next, also when that isn't in view.
        const at = event.target.getBoundingClientRect();
        const all = event.currentTarget.getBoundingClientRect();
        const seen =
          at.right > all.left && at.left < all.right && at.bottom > all.top && at.top < all.bottom;
        if (!seen && !following.current) onLost();
      }}
      onPointerLeave={() => onSay('')}
      onPointerDown={(event) => {
        dragged.current = false;
        if (event.button !== 0) return;
        const grab = (event.target as Element).closest('[data-grab]')?.getAttribute('data-grab');
        press.current = { x: event.clientX, y: event.clientY, grab: grab ?? undefined, far: false };
      }}
      onPointerUp={onLetGo}
      onClickCapture={(event) => {
        if (dragged.current) event.stopPropagation();
        dragged.current = false;
      }}
      onPointerMove={(event) => {
        onDrag(event);
        if (hand && svg.current) {
          const { x, y } = pointIn(svg.current, event);
          setHeld({ x, y: y + 6 });
        }
      }}
      onClick={() => hand && drop()}
      onKeyDown={(event) => event.key === 'Escape' && drop()}
    >
      <defs>
        <pattern id="vents" width={12} height={10} patternUnits="userSpaceOnUse">
          <circle cx={3} cy={3} r={2.2} fill="#0005" />
          <circle cx={9} cy={8} r={2.2} fill="#0005" />
        </pattern>
      </defs>
      <Building />
      {walls.map((port) => (
        <path
          key={port}
          d={inWall(port)}
          className={styles.inWall}
          data-say={`The cable in the wall, from socket ${port} to the patch panel. Nobody touches this one.`}
        />
      ))}
      <Plates />
      {desks.map((desk) => (
        <Computer
          key={desk}
          desk={desk}
          page={pages[desk]}
          light={lit(net, nic(desk))}
          onOpen={() => onOpen(desk)}
        />
      ))}
      <Frame />
      <Gear net={net} onOpen={onOpen} />

      {Object.entries(net.cables).map(([id, cable]) => {
        const side = hand?.cable === id ? hand.side : undefined;
        const at = side !== undefined && held ? { side, at: held } : undefined;
        return (
          <g key={id} className={styles.lead}>
            <Lead
              curve={curve(cable, id, at)}
              colour={cable.colour}
              faint={!!step}
              say={`Cable ${cable.label}, from ${cable.ends.map((end) => (end ? socketName(end) : 'a loose end')).join(' to ')}.`}
            />
          </g>
        );
      })}
      {Object.entries(net.cables).map(([id, cable]) =>
        cable.label.startsWith('Desk') ? null : (
          <Label key={id} d={curve(cable, id)} text={cable.label} />
        ),
      )}

      {sockets.map((end) => {
        const [, cable] = cableIn(net, end) ?? [];
        const at = socketAt(end);
        if (cable) {
          return (
            <Use
              key={key(end)}
              name={`Pull cable ${cable.label} out of ${socketName(end)}`}
              say={sight(net, end)}
              marks={{ 'data-grab': key(end) }}
              onUse={() => pull(end)}
            >
              <rect x={at.x - 19} y={at.y - 19} width={38} height={38} fill="transparent" />
              <Plug at={at} colour={cable.colour} />
            </Use>
          );
        }
        if (hand) {
          return (
            <Use
              key={key(end)}
              name={`Plug it into ${socketName(end)}`}
              say={`${socketName(end)}: click to plug the cable in here.`}
              marks={{ 'data-free': key(end) }}
              onUse={() => plug(end)}
              quiet
            >
              <rect
                x={at.x - 17}
                y={at.y - 15}
                width={34}
                height={30}
                rx={4}
                className={styles.free}
              />
            </Use>
          );
        }
        return (
          <rect
            key={key(end)}
            x={at.x - 17}
            y={at.y - 15}
            width={34}
            height={30}
            fill="transparent"
            data-say={sight(net, end)}
          />
        );
      })}

      {Object.entries(net.cables).flatMap(([id, cable]) =>
        ([0, 1] as const).map((side) => {
          if (cable.ends[side]) return null;
          const mine = hand?.cable === id && hand.side === side;
          const at = mine && held ? held : looseAt(cable, id, side);
          return (
            <g key={`${id} ${side}`} className={mine ? styles.held : undefined}>
              <Use
                name={`Pick up the loose end of cable ${cable.label}`}
                say={`The loose end of cable ${cable.label}. Click to pick it up, then click a socket.`}
                marks={{ 'data-grab': `loose ${id} ${side}` }}
                onUse={() => (mine ? drop() : take(id, side))}
              >
                <rect x={at.x - 20} y={at.y - 24} width={40} height={50} fill="transparent" />
                <LoosePlug at={at} colour={cable.colour} />
              </Use>
            </g>
          );
        }),
      )}
      {step && <Packet net={net} step={step} onDone={onArrive} />}
    </svg>
  );
}

/** The label that's stuck around a cable, near the end that goes down from its socket. */
function Label({ d, text }: { d: { d: string }; text: string }) {
  const numbers = d.d.match(/-?\d+/g)?.map(Number) ?? [];
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] = numbers;
  const t = 0.5;
  const mix = (a: number, b: number, c: number, e: number) =>
    (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * e;
  return (
    <g className={styles.lead}>
      <Tape x={mix(x0, x1, x2, x3)} y={mix(y0, y1, y2, y3)} size={12}>
        {text}
      </Tape>
    </g>
  );
}
