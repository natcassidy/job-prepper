import { memo } from 'react';
import type { Page } from '../../net/lab';
import { names } from '../../net/net';
import {
  type Box,
  dock,
  plates,
  riser,
  rooms,
  screens,
  tower,
  towers,
  tray,
  world,
} from './layout';
import { Jack, Tag, Tape, Use } from './parts';
import styles from './scene.module.css';

type Desk = 'teach' | 'student' | 'dana';

/** The building itself. Nothing in it can be used, so it's drawn once. */
export const Building = memo(function Building() {
  const { room, staff, server } = rooms;
  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: it's only drawn, and nothing in it takes the focus
    <g aria-hidden="true">
      <rect {...rect(world)} className={styles.structure} />
      {[room, staff].map((each) => (
        <g key={each.y}>
          <rect {...rect(each)} className={styles.wall} />
          <rect
            x={each.x}
            y={each.y + each.h - 30}
            width={each.w}
            height={30}
            className={styles.floor}
          />
          <rect
            x={each.x}
            y={each.y + each.h - 38}
            width={each.w}
            height={8}
            className={styles.skirting}
          />
        </g>
      ))}
      <rect {...rect(server)} className={styles.serverWall} />
      <rect
        x={server.x}
        y={server.y + server.h - 30}
        width={server.w}
        height={30}
        className={styles.serverFloor}
      />

      {/* The tray that carries every room's cables to the rack. */}
      <g data-say="A cable tray. The cables in the walls run along it to the rack.">
        <rect x={40} y={tray - 12} width={1116} height={24} className={styles.tray} />
        <rect x={riser - 12} y={tray - 12} width={24} height={560} className={styles.tray} />
        <path
          d={`M54 ${tray}H1156`}
          strokeWidth={24}
          strokeDasharray="4 25"
          className={styles.rung}
        />
      </g>

      <text x={room.x + 20} y={room.y + room.h - 8} className={styles.roomName}>
        Room 12
      </text>
      <text x={staff.x + 20} y={staff.y + staff.h - 8} className={styles.roomName}>
        Staff room
      </text>

      {[40, 540].map((x) => (
        <g key={x}>
          <rect x={x} y={312} width={372} height={14} rx={3} className={styles.wood} />
          <path d={`M${x + 16} 326v184M${x + 356} 326v184`} className={styles.leg} />
        </g>
      ))}
      <rect x={190} y={872} width={560} height={14} rx={3} className={styles.wood} />
      <path d="M210 886v150M730 886v150" className={styles.leg} />
      <Mug />
    </g>
  );
});

const Mug = () => (
  <g className={styles.mug}>
    <path d="M206 836h28v36h-28z" />
    <path d="M206 844c-14 0-14 18 0 18" fill="none" strokeWidth={4} />
  </g>
);

const rect = ({ x, y, w, h }: Box) => ({ x, y, width: w, height: h });

/** What's on a screen in the room, small. The same page as on the computer itself. */
function OnScreen({ x, y, w, h, page }: Box & { page: Page }) {
  const good = page.is === 'site';
  return (
    <g className={styles.through}>
      <rect {...rect({ x, y, w, h })} fill="#16324f" />
      <rect x={x + 10} y={y + 9} width={w - 20} height={h - 26} rx={3} fill="#fff" />
      <path
        d={`M${x + 10} ${y + 24}h${w - 20}v-12a3 3 0 0 0 -3 -3h${26 - w}a3 3 0 0 0 -3 3z`}
        fill="#d8dde3"
      />
      <rect x={x + 34} y={y + 12} width={w - 80} height={9} rx={4.5} fill="#fff" />
      <rect x={x} y={y + h - 13} width={w} height={13} fill="#0e2136" />
      {good ? (
        <g>
          <rect x={x + 10} y={y + 24} width={w - 20} height={34} fill="#1c7c6c" />
          <text x={x + 24} y={y + 47} fontSize={18} fontWeight={600} fill="#fff">
            Learning site
          </text>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x={x + 24 + i * ((w - 44) / 3)}
                y={y + 70}
                width={(w - 72) / 3}
                height={34}
                rx={3}
                fill="#cfe6e0"
              />
              <rect
                x={x + 24 + i * ((w - 44) / 3)}
                y={y + 109}
                width={(w - 110) / 3}
                height={5}
                rx={2}
                fill="#b9c2c9"
              />
            </g>
          ))}
        </g>
      ) : (
        <g>
          <path
            d={`M${x + 28} ${y + 40}h16l7 7v21h-23z M${x + 34} ${y + 56}h2M${x + 43} ${y + 56}h2M${x + 34} ${y + 64}q5.500 -5 11 0`}
            fill="none"
            stroke="#6a7178"
            strokeWidth={2}
          />
          <text x={x + 28} y={y + 91} fontSize={17} fontWeight={600} fill="#24282c">
            {page.title}
          </text>
          <text x={x + 28} y={y + 111} fontSize={11.5} fill="#5b636b" className={styles.mono}>
            {page.code}
          </text>
        </g>
      )}
    </g>
  );
}

/** A desk's computer: its screen to use, and the back of the box with its one network port. */
export function Computer({
  desk,
  page,
  light,
  onOpen,
}: {
  desk: Desk;
  page: Page;
  light: boolean;
  onOpen: () => void;
}) {
  const screen = screens[desk];
  const { x, y, w, h } = screen;
  const mid = x + w / 2;
  const works = page.is === 'site' ? 'the learning site is open' : `it says “${page.title}”`;
  const shows = page.is === 'site' ? 'Learning site' : `${page.title} ${page.code}`;
  const say = `${names[desk]}. On its screen, ${works}. Click to use this computer.`;
  return (
    <g>
      <Use name={`Use ${names[desk]}. On its screen: ${shows}`} say={say} onUse={onOpen}>
        {desk === 'dana' ? (
          <g>
            <rect x={x - 8} y={y - 8} width={w + 16} height={h + 18} rx={8} fill="#2b2e33" />
            <path d={`M${x - 8} ${y + h + 10}h${w + 16}l30 24h-${w + 76}z`} fill="#9aa1a9" />
            <path d={`M${x - 4} ${y + h + 15}h${w + 8}l14 11h-${w + 36}z`} fill="#3a3e44" />
            <rect x={x - 38} y={y + h + 34} width={w + 76} height={5} rx={2.5} fill="#7b828a" />
          </g>
        ) : (
          <g>
            <path d={`M${mid - 18} ${y + h}h36l5 26h-46z`} fill="#4a4e54" />
            <rect x={mid - 52} y={y + h + 22} width={104} height={7} rx={3} fill="#33373c" />
            <rect x={x - 9} y={y - 9} width={w + 18} height={h + 20} rx={7} fill="#1d1f22" />
          </g>
        )}
      </Use>
      {/* On top of the button and not in it: what's on the screen isn't the button's label. */}
      <OnScreen {...screen} page={page} />
      <Use name={`Use ${names[desk]}`} say={say} onUse={onOpen} quiet>
        <Tag x={mid} y={y - 34}>
          {names[desk]}
        </Tag>
      </Use>
      {desk === 'dana' ? <Dock light={light} /> : <Tower desk={desk} light={light} />}
    </g>
  );
}

function Tower({ desk, light }: { desk: 'teach' | 'student'; light: boolean }) {
  const { x, y } = towers[desk];
  const { w, h } = tower;
  return (
    <g data-say={`The back of ${names[desk]}. The network port is among the others.`}>
      <rect x={x} y={y} width={w} height={h} rx={4} className={styles.tower} />
      <rect x={x + 8} y={y + 8} width={w - 16} height={40} rx={2} fill="#17191b" />
      <g data-say="The power supply: its fan and the power socket. Nothing to do with the network.">
        <circle cx={x + 32} cy={y + 28} r={16} fill="#23262a" stroke="#555b62" />
        <path
          d={`M${x + 32} ${y + 12}v32M${x + 16} ${y + 28}h32M${x + 21} ${y + 17}l22 22M${x + 43} ${y + 17}l-22 22`}
          stroke="#555b62"
        />
        <rect x={x + 62} y={y + 16} width={24} height={18} rx={2} fill="#000" stroke="#555b62" />
        <path
          d={`M${x + 69} ${y + 22}v6M${x + 74} ${y + 20}v6M${x + 79} ${y + 22}v6`}
          stroke="#aab0b6"
          strokeWidth={1.6}
        />
      </g>
      <rect x={x + 6} y={y + 53} width={37} height={62} rx={2} fill="#c3c8cd" />
      <g data-say="USB ports.">
        {[0, 1].map((i) => (
          <rect
            key={i}
            x={x + 11 + i * 15}
            y={y + 58}
            width={11}
            height={8}
            rx={1}
            fill="#2f6bd0"
            stroke="#333"
            strokeWidth={0.7}
          />
        ))}
      </g>
      <g data-say="Sound: line in, speakers and microphone.">
        {['#5aa7e0', '#6ac27a', '#e08aa8'].map((colour, i) => (
          <circle
            key={colour}
            cx={x + 14 + i * 10.5}
            cy={y + 109}
            r={3.4}
            fill={colour}
            stroke="#333"
          />
        ))}
      </g>
      <g data-say="The fan at the back of the case.">
        <circle cx={x + 73} cy={y + 82} r={25} fill="#17191b" stroke="#6b7178" />
        <circle cx={x + 73} cy={y + 82} r={7} fill="#4b5056" />
        <path d={`M${x + 73} ${y + 58}v48M${x + 49} ${y + 82}h48`} stroke="#4b5056" />
      </g>
      <g data-say="The graphics card: this is where the monitor plugs in.">
        <rect x={x + 8} y={y + 122} width={88} height={11} rx={2} fill="#b7bcc2" />
        <path d={`M${x + 16} ${y + 125}h18v5h-18zM${x + 42} ${y + 125}h18v5h-18z`} fill="#22252a" />
        <rect x={x + 8} y={y + 138} width={88} height={11} rx={2} fill="#8f959c" />
      </g>
      <Jack x={x + 24} y={y + 88} led={light} />
    </g>
  );
}

function Dock({ light }: { light: boolean }) {
  const { x, y, w, h } = dock;
  return (
    <g data-say="A dock. A thin laptop has no network port of its own, so this adds one over USB-C.">
      <path
        d={`M${x} ${y + 20}C${x - 26} ${y + 20} ${x - 30} ${y + 4} ${x - 46} ${y + 4}`}
        fill="none"
        stroke="#2c2f33"
        strokeWidth={5}
      />
      <rect x={x} y={y} width={w} height={h} rx={5} fill="#3b3f45" stroke="#1e2023" />
      <rect x={x + 12} y={y + 12} width={16} height={9} rx={1} fill="#2f6bd0" />
      <rect x={x + 34} y={y + 12} width={16} height={9} rx={1} fill="#2f6bd0" />
      <rect x={x + 56} y={y + 12} width={20} height={9} rx={1} fill="#101214" />
      <Jack x={x + w - 20} y={y + 17} led={light} />
    </g>
  );
}

export const Plates = memo(function Plates() {
  return (
    <g>
      {plates.map(({ x, y, ports }) => (
        <g key={ports[0]}>
          <rect x={x - 48} y={y - 42} width={96} height={68} rx={5} className={styles.plate} />
          {ports.map((port, i) => (
            <g key={port}>
              <Tape x={x + (i === 0 ? -22 : 22)} y={y - 28} size={10}>
                {port}
              </Tape>
              <Jack x={x + (i === 0 ? -20 : 20)} y={y} pale />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
});
