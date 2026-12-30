import { memo } from 'react';
import { lit } from '../../net/flow';
import { type DeviceId, type Net, names, panel } from '../../net/net';
import { type Box, gear, patchX, rack, slot, socketAt, U } from './layout';
import { Jack, Led, Tape, Use } from './parts';
import styles from './scene.module.css';

const rect = ({ x, y, w, h }: Box) => ({ x, y, width: w, height: h });

const Ears = ({ x, y, w, h }: Box) => (
  <g fill="#0a0b0c">
    {[x + 10, x + w - 20].map((at) => (
      <g key={at}>
        <circle cx={at + 5} cy={y + 14} r={5} />
        <circle cx={at + 5} cy={y + h - 14} r={5} />
      </g>
    ))}
  </g>
);

const units = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]; // counted from the floor, as on a real rack
const rings = [96, 242, 388, 534, 680, 826];

/** The frame, and the parts that only hold or guide something. */
export const Frame = memo(function Frame() {
  const blanks = [slot(3), slot(6)];
  return (
    <g>
      <rect
        x={rack.x - 34}
        y={rack.y - 34}
        width={rack.w + 68}
        height={rack.h + 74}
        rx={8}
        className={styles.frame}
      />
      <rect x={rack.x - 8} y={rack.y - 8} width={rack.w + 16} height={rack.h + 12} fill="#08090a" />
      <text
        x={rack.x + rack.w / 2}
        y={rack.y - 15}
        textAnchor="middle"
        fontSize={15}
        fontWeight={600}
        fill="#c9ced4"
      >
        Server room, rack 1
      </text>
      {units.map((unit) => (
        <text
          key={unit}
          x={rack.x - 21}
          y={rack.y + (10 - unit) * U + 50}
          textAnchor="middle"
          fontSize={14}
          fill="#aeb4ba"
        >
          {unit}
        </text>
      ))}
      <g data-say="A blank panel. It closes a gap, so the cooling air goes through the equipment and not around it.">
        {blanks.map((each) => (
          <g key={each.y}>
            <rect {...rect(each)} rx={3} fill="#1c1e21" stroke="#2f3338" />
            <Ears {...each} />
          </g>
        ))}
      </g>
      <g data-say="A cable manager. Leads go through its rings, so they don’t hang in front of the ports.">
        <rect {...rect(gear.tidy)} rx={3} fill="#1c1e21" stroke="#2f3338" />
        <Ears {...gear.tidy} />
        {rings.map((x) => (
          <rect
            key={x}
            x={rack.x + x}
            y={gear.tidy.y + 16}
            width={22}
            height={54}
            rx={8}
            fill="none"
            stroke="#5a6067"
            strokeWidth={5}
          />
        ))}
      </g>
      <g data-say="The patch panel. Each hole is the other end of a cable in the wall, with the number of its wall socket.">
        <rect {...rect(gear.patch)} rx={3} fill="#17181a" stroke="#33373c" />
        <Ears {...gear.patch} />
        {panel.map((port, i) => (
          <g key={port}>
            <rect
              x={patchX(i) - 16.5}
              y={gear.patch.y + 15}
              width={33}
              height={16}
              fill="#f5f5ef"
            />
            <text
              x={patchX(i)}
              y={gear.patch.y + 27}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={600}
              fill="#17181a"
              className={styles.mono}
            >
              {port}
            </text>
            <Jack x={patchX(i)} y={gear.patch.y + 52} />
          </g>
        ))}
      </g>
    </g>
  );
});

const Power = ({ x, y }: { x: number; y: number }) => (
  <g data-say="A power supply. Many servers have two, so one can fail or be swapped while it runs.">
    <rect x={x} y={y} width={96} height={62} rx={3} fill="#23262a" stroke="#5d646b" />
    <circle cx={x + 30} cy={y + 31} r={21} fill="#111214" stroke="#5d646b" />
    <path
      d={`M${x + 30} ${y + 10}v42M${x + 9} ${y + 31}h42M${x + 15} ${y + 16}l30 30M${x + 45} ${y + 16}l-30 30`}
      stroke="#4b5157"
    />
    <rect x={x + 60} y={y + 10} width={26} height={22} rx={2} fill="#000" stroke="#5d646b" />
    <Led x={x + 73} y={y + 46} on big />
  </g>
);

const Vents = ({ x, y, w, h }: Box) => (
  <rect x={x} y={y} width={w} height={h} rx={2} fill="url(#vents)" />
);

const consolePort =
  'A console port. A laptop with a cable in here gets the command line, even when the network is down. Click to use it.';

/**
 * The boxes in the rack. A click on one opens what you'd manage it with. Each button holds only its own
 * name: the small print is drawn on top.
 */
export function Gear({ net, onOpen }: { net: Net; onOpen: (device: DeviceId) => void }) {
  const on = (device: DeviceId, port: string) => lit(net, { device, port });
  const { sw01, rt01, fw01, dns01, lms01 } = gear;
  return (
    <g>
      <Use
        name="Open the console of sw01, the switch"
        onUse={() => onOpen('sw01')}
        say="sw01, the switch. It joins cables into networks, one VLAN for each room. Click for its command line."
      >
        <rect {...rect(sw01)} rx={3} fill="#24414c" stroke="#4d707e" />
        <Ears {...sw01} />
        <text x={sw01.x + 44} y={sw01.y + 36} fontSize={24} fontWeight={700} fill="#f0f5f7">
          sw01
        </text>
        <Led x={sw01.x + 172} y={sw01.y + 30} on big />
        <g data-say={consolePort}>
          <rect x={sw01.x + 806} y={sw01.y + 22} width={78} height={42} rx={3} fill="#182c34" />
          <path d={`M${sw01.x + 834} ${sw01.y + 46}h22v11h-22z`} fill="#000" stroke="#5fb3d4" />
        </g>
      </Use>
      <text x={sw01.x + 44} y={sw01.y + 60} fontSize={14} fill="#bfd3db">
        Switch, 24 ports
      </text>
      <text x={sw01.x + 845} y={sw01.y + 40} textAnchor="middle" fontSize={12} fill="#9fd0e4">
        Console
      </text>
      {Object.keys(net.ports).map((port) => {
        const spot = socketAt({ device: 'sw01', port });
        const top = spot.out.y < 0;
        return (
          <g key={port}>
            <Jack x={spot.x} y={spot.y} flip={!top} led={on('sw01', port)} />
            <text
              x={spot.x + 8}
              y={top ? spot.y - 17 : spot.y + 24}
              fontSize={10}
              fontWeight={700}
              fill="#fff"
            >
              {port}
            </text>
          </g>
        );
      })}

      <Use
        name="Open the console of rt01, the router"
        onUse={() => onOpen('rt01')}
        say="rt01, the router. It passes packets from one network to another. Click for its command line."
      >
        <rect {...rect(rt01)} rx={3} fill="#3a4047" stroke="#6b737c" />
        <Ears {...rt01} />
        <text x={rt01.x + 44} y={rt01.y + 36} fontSize={24} fontWeight={700} fill="#f3f4f5">
          rt01
        </text>
        <Led x={rt01.x + 172} y={rt01.y + 30} on big />
        <Vents x={rt01.x + 210} y={rt01.y + 14} w={220} h={58} />
        <g data-say={consolePort}>
          <rect x={rt01.x + 806} y={rt01.y + 22} width={78} height={42} rx={3} fill="#24282d" />
          <path d={`M${rt01.x + 834} ${rt01.y + 46}h22v11h-22z`} fill="#000" stroke="#5fb3d4" />
        </g>
      </Use>
      <text x={rt01.x + 44} y={rt01.y + 60} fontSize={14} fill="#c9ced4">
        Router
      </text>
      <text x={rt01.x + 845} y={rt01.y + 40} textAnchor="middle" fontSize={12} fill="#9fd0e4">
        Console
      </text>
      {['0', '1', '2'].map((port) => {
        const { x, y } = socketAt({ device: 'rt01', port });
        return (
          <g key={port}>
            <Jack x={x} y={y} led={on('rt01', port)} />
            <text x={x - 20} y={y + 5} textAnchor="end" fontSize={13} fill="#f3f4f5">
              0/{port}
            </text>
          </g>
        );
      })}

      <Use
        name="Open the web page of fw01, the firewall"
        onUse={() => onOpen('fw01')}
        say="fw01, the firewall. It decides what may reach the servers. Click for its settings, on a web page."
      >
        <rect {...rect(fw01)} rx={3} fill="#d5d9dd" stroke="#9ba2a9" />
        <Ears {...fw01} />
        <text x={fw01.x + 44} y={fw01.y + 36} fontSize={24} fontWeight={700} fill="#1c1f22">
          fw01
        </text>
        <Led x={fw01.x + 172} y={fw01.y + 30} on big />
        <Vents x={fw01.x + 210} y={fw01.y + 14} w={200} h={58} />
      </Use>
      <text x={fw01.x + 44} y={fw01.y + 60} fontSize={14} fill="#454b51">
        Firewall
      </text>
      {['1', '2', '3'].map((port) => {
        const { x, y } = socketAt({ device: 'fw01', port });
        return (
          <g key={port}>
            <Jack x={x} y={y} led={on('fw01', port)} />
            <text
              x={x - 22}
              y={y + 5}
              textAnchor="end"
              fontSize={14}
              fontWeight={600}
              fill="#1c1f22"
            >
              {port}
            </text>
          </g>
        );
      })}

      <Server
        at={dns01}
        name="dns01"
        what="DNS and DHCP"
        say="DNS01, a Windows server. It turns names into addresses, and hands addresses out. Click to use it."
        light={on('dns01', '1')}
        onOpen={() => onOpen('dns01')}
      />
      <Server
        at={lms01}
        name="lms01"
        what="Learning site"
        say="LMS01, a Windows server. The learning site runs on it. Click to use it."
        light={on('lms01', '1')}
        onOpen={() => onOpen('lms01')}
      />
    </g>
  );
}

/** A server from behind, where its cables go. */
function Server({
  at,
  name,
  what,
  say,
  light,
  onOpen,
}: {
  at: Box;
  name: 'dns01' | 'lms01';
  what: string;
  say: string;
  light: boolean;
  onOpen: () => void;
}) {
  const { x, y, h } = at;
  const nic = socketAt({ device: name, port: '1' });
  const tall = h > U;
  return (
    <g>
      <Use name={`Use ${names[name]}, ${what}`} say={say} onUse={onOpen}>
        <rect {...rect(at)} rx={3} fill="#474c53" stroke="#747b83" />
        <Ears {...at} />
        <Tape x={x + 84} y={y + 26} size={19}>
          {names[name]}
        </Tape>
        <Vents x={x + 176} y={y + 14} w={tall ? 380 : 180} h={58} />
        {tall && <Vents x={x + 44} y={y + 96} w={330} h={64} />}
        <Power x={x + 700} y={tall ? y + 98 : y + 12} />
        <Power x={x + 804} y={tall ? y + 98 : y + 12} />
        {tall && (
          <g data-say="Slots for extra cards. These are covered.">
            {[0, 1, 2].map((i) => (
              <rect
                key={i}
                x={x + 620 + i * 96}
                y={y + 16}
                width={84}
                height={20}
                rx={2}
                fill="#9aa1a8"
                stroke="#2c3035"
              />
            ))}
            {[0, 1, 2].map((i) => (
              <rect
                key={i}
                x={x + 620 + i * 96}
                y={y + 46}
                width={84}
                height={20}
                rx={2}
                fill="#9aa1a8"
                stroke="#2c3035"
              />
            ))}
          </g>
        )}
        <g data-say="A second network port. It isn’t used here.">
          <rect
            x={nic.x + 22}
            y={nic.y - 15}
            width={34}
            height={30}
            rx={3}
            fill="#2b2f34"
            stroke="#6b737b"
          />
        </g>
        <g data-say="The management port. With it, somebody can turn the server on from another computer that can reach this port. Many can show its screen too, sometimes with a paid licence.">
          <rect
            x={nic.x - 76}
            y={nic.y - 15}
            width={34}
            height={30}
            rx={3}
            fill="#2b2f34"
            stroke="#6b737b"
          />
        </g>
        <g data-say="USB ports, and VGA for a screen.">
          <rect x={nic.x + 72} y={nic.y - 13} width={9} height={26} rx={1} fill="#2f6bd0" />
          <rect x={nic.x + 86} y={nic.y - 13} width={9} height={26} rx={1} fill="#2f6bd0" />
          {!tall && (
            <rect
              x={nic.x + 104}
              y={nic.y - 11}
              width={44}
              height={22}
              rx={5}
              fill="#24478f"
              stroke="#cfd4d9"
            />
          )}
        </g>
      </Use>
      <text x={x + 44} y={y + 62} fontSize={14} fill="#dde1e5">
        {what}
      </text>
      <text x={nic.x - 59} y={nic.y + 4} textAnchor="middle" fontSize={9} fill="#dde1e5">
        MGMT
      </text>
      <g data-say={`The network port of ${names[name]}.`}>
        <Jack x={nic.x} y={nic.y} led={light} />
      </g>
    </g>
  );
}
