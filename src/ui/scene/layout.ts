import { type Cable, type DeviceId, type End, healthy, panel } from '../../net/net';

/**
 * Where everything is in the picture. It's one drawing: two rooms on the left, the rack on the right.
 * Every socket has one place, so cables, lights and packets are drawn from the network itself.
 */
export const world = { x: 0, y: 0, w: 2200, h: 1090 };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Spot {
  x: number;
  y: number;
}
/** A socket, and which way a cable leaves it. */
export interface Socket extends Spot {
  out: Spot;
}

const up = { x: 0, y: -1 };
const down = { x: 0, y: 1 };
const right = { x: 1, y: 0 };

export const rooms = {
  room: { x: 24, y: 50, w: 1040, h: 490 },
  staff: { x: 24, y: 574, w: 1040, h: 492 },
  server: { x: 1104, y: 50, w: 1072, h: 1016 },
} satisfies Record<string, Box>;
export const riser = 1084; // where the cables go up between the rooms and the server room
export const tray = 28;

/** One rack unit is this high. */
export const U = 90;
export const rack = { x: 1168, y: 118, w: 944, h: 10 * U };
export const slot = (n: number, units = 1): Box => ({
  x: rack.x,
  y: rack.y + n * U,
  w: rack.w,
  h: units * U - 4,
});

export const gear = {
  patch: slot(0),
  tidy: slot(1),
  sw01: slot(2),
  rt01: slot(4),
  fw01: slot(5),
  dns01: slot(7),
  lms01: slot(8, 2),
};

/** The tower of a PC, seen from behind, and the wall plate beside it. */
export const towers = { teach: { x: 300, y: 350 }, student: { x: 800, y: 350 } };
export const tower = { w: 104, h: 160 };
export const screens: Record<'teach' | 'student' | 'dana', Box> = {
  teach: { x: 66, y: 128, w: 260, h: 156 },
  student: { x: 566, y: 128, w: 260, h: 156 },
  dana: { x: 250, y: 666, w: 270, h: 168 },
};
export const dock = { x: 590, y: 838, w: 120, h: 34 };
/** Two sockets on each plate. */
export const plates = [
  { x: 488, y: 420, ports: ['12-03', '12-04'] },
  { x: 988, y: 420, ports: ['12-05', '12-06'] },
  { x: 850, y: 930, ports: ['S-07', 'S-08'] },
];

export const patchX = (i: number) => rack.x + 72 + i * 35 + (i >= 12 ? 14 : 0);
const switchX = (column: number) => rack.x + 214 + column * 44 + Math.floor(column / 6) * 16;

/** Where a socket is, or nothing for one that isn't in the picture. */
export function socketAt({ device, port }: End): Socket {
  switch (device) {
    case 'teach':
    case 'student': {
      const { x, y } = towers[device];
      return { x: x + 24, y: y + 88, out: down };
    }
    case 'dana':
      return { x: dock.x + dock.w - 20, y: dock.y + 17, out: right };
    case 'wall': {
      const plate = plates.find(({ ports }) => ports.includes(port));
      const at = plate?.ports.indexOf(port) ?? 0;
      return { x: (plate?.x ?? 0) + (at === 0 ? -20 : 20), y: plate?.y ?? 0, out: down };
    }
    case 'patch':
      return { x: patchX(panel.indexOf(port)), y: gear.patch.y + 52, out: down };
    case 'sw01': {
      const n = Number(port) - 1;
      const top = n % 2 === 0;
      return {
        x: switchX(Math.floor(n / 2)),
        y: gear.sw01.y + (top ? 26 : 61),
        out: top ? up : down,
      };
    }
    case 'rt01':
      return {
        x: rack.x + 500 + Number(port) * 76,
        y: gear.rt01.y + 46,
        out: port === '0' ? up : down,
      };
    case 'fw01':
      return {
        x: rack.x + 420 + Number(port) * 76,
        y: gear.fw01.y + 46,
        out: port === '1' ? up : down,
      };
    case 'dns01':
      return { x: rack.x + 440, y: gear.dns01.y + 50, out: up };
    case 'lms01':
      return { x: rack.x + 590, y: gear.lms01.y + 132, out: up };
  }
}

const at = ({ x, y }: Spot, { x: dx, y: dy }: Spot, by: number): Spot => ({
  x: x + dx * by,
  y: y + dy * by,
});

/** Where an end that hangs loose is: a hand's width from where it belongs, or below its other end. */
export function looseAt(cable: Cable, id: string, side: 0 | 1): Spot {
  const other = cable.ends[side === 0 ? 1 : 0];
  const home = healthy().cables[id]?.ends[side];
  const place = home && socketAt(home);
  if (place && (home.device === 'wall' || home.device === 'teach' || home.device === 'student')) {
    return { x: place.x + 46, y: place.y + 62 };
  }
  if (place && home.device === 'dana') return { x: place.x + 74, y: place.y + 74 };
  const from = place ?? (other ? socketAt(other) : { x: rack.x, y: rack.y });
  return { x: from.x + 30, y: from.y + 74 };
}

export interface Curve {
  from: Spot;
  to: Spot;
  d: string;
}

/** A cable hangs: it leaves each socket the way the socket faces, and bends in between. */
export function curve(cable: Cable, id: string, held?: { side: 0 | 1; at: Spot }): Curve {
  const place = (side: 0 | 1): Socket => {
    if (held?.side === side) return { ...held.at, out: up };
    const end = cable.ends[side];
    return end ? socketAt(end) : { ...looseAt(cable, id, side), out: up };
  };
  const [a, b] = [place(0), place(1)];
  const far = Math.abs(a.y - b.y) * 0.55 + Math.abs(a.x - b.x) * 0.22;
  const bend = Math.min(170, Math.max(44, far));
  const [c, d] = [at(a, a.out, bend), at(b, b.out, bend)];
  const say = ({ x, y }: Spot) => `${Math.round(x)} ${Math.round(y)}`;
  return { from: a, to: b, d: `M${say(a)} C${say(c)} ${say(d)} ${say(b)}` };
}

/** The cable that's in the wall, from a socket to the back of the patch panel. */
export function inWall(port: string): string {
  const from = socketAt({ device: 'wall', port });
  const to = socketAt({ device: 'patch', port });
  const staff = port.startsWith('S');
  const shift = (panel.indexOf(port) % 12) * 1.5 - 8;
  const ceiling = staff ? 558 : tray;
  const way: Spot[] = [
    from,
    { x: from.x, y: ceiling + shift / 2 },
    ...(staff
      ? [
          { x: riser, y: ceiling + shift / 2 },
          { x: riser, y: tray + shift / 2 },
        ]
      : []),
    { x: rack.x - 26, y: tray + shift / 2 },
    { x: rack.x - 26, y: to.y },
    to,
  ];
  return `M${way.map(({ x, y }) => `${x} ${y}`).join(' L')}`;
}

/** What to look at for each device, with what it's joined to. */
export function near(device: DeviceId): Box {
  switch (device) {
    case 'teach':
      return { x: 34, y: 66, w: 516, h: 474 };
    case 'student':
      return { x: 534, y: 66, w: 516, h: 474 };
    case 'dana':
      return { x: 200, y: 584, w: 760, h: 480 };
    default:
      return views.rack; // the cables are half of the story, so the whole rack stays in view
  }
}

const around = ({ x, y, w, h }: Box, by: number): Box => ({
  x: x - by,
  y: y - by,
  w: w + 2 * by,
  h: h + 2 * by,
});

export const views = {
  building: world,
  room: around(rooms.room, 14),
  staff: around(rooms.staff, 14),
  rack: around(rooms.server, 14),
};
export type View = keyof typeof views;
