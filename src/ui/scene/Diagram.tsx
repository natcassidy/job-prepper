import type { ReactNode } from 'react';
import styles from './diagram.module.css';

/**
 * The drawing that every network should have: how it was built, and not how it is now. It's drawn by
 * hand, and a test holds it against the healthy network.
 */
export function Diagram() {
  return (
    <div className={styles.sheet}>
      <svg viewBox="0 0 1360 700" role="img" aria-labelledby="diagram-title diagram-about">
        <title id="diagram-title">How the network was built</title>
        <desc id="diagram-about">
          Room 12 is VLAN 12, 10.20.12.0/24. The staff room is VLAN 8, 10.20.8.0/24. Both go through
          sw01 and a trunk to rt01, which has 10.20.12.1 and 10.20.8.1. It’s joined to fw01 by
          10.20.255.0/30. Behind fw01 are DNS01, 10.20.0.10, and LMS01, 10.20.4.32.
        </desc>

        <Zone
          x={24}
          y={92}
          w={262}
          h={222}
          tone="room"
          title="VLAN 12, Room 12"
          net="10.20.12.0/24"
        />
        <Node x={155} y={196} title="RM12-TEACH" lines={['10.20.12.5 by DHCP', 'socket 12-03']} />
        <Node x={155} y={270} title="RM12-01" lines={['10.20.12.20 by DHCP', 'socket 12-05']} />

        <Zone
          x={24}
          y={346}
          w={262}
          h={150}
          tone="staff"
          title="VLAN 8, staff room"
          net="10.20.8.0/24"
        />
        <Node x={155} y={450} title="LT-DANA" lines={['10.20.8.51 by DHCP', 'socket S-07']} />

        <path className={styles.room} d="M236 190H364V256H396M236 278H396" />
        <path className={styles.staff} d="M236 450H364V334H396" />
        <Note x={324} y={181}>
          Gi1/0/3
        </Note>
        <Note x={324} y={269}>
          Gi1/0/5
        </Note>
        <Note x={324} y={441}>
          Gi1/0/13
        </Note>

        <Node x={450} y={296} w={108} h={112} title="sw01" lines={['switch']} />
        <path className={styles.trunk} d="M504 296H704" />
        <Note x={604} y={278}>
          trunk, VLANs 8 and 12
        </Note>
        <Note x={544} y={322}>
          Gi1/0/24
        </Note>
        <Note x={676} y={322}>
          Gi0/0
        </Note>

        <Node x={760} y={296} w={112} h={112} title="rt01" lines={['router']} />
        <Note x={760} y={204}>
          Gi0/0.12 is 10.20.12.1
        </Note>
        <Note x={760} y={226}>
          Gi0/0.8 is 10.20.8.1
        </Note>
        <Note x={760} y={376}>
          passes DHCP on to 10.20.0.10
        </Note>
        <path className={styles.plain} d="M816 296H960" />
        <Note x={888} y={278}>
          10.20.255.0/30
        </Note>
        <Note x={836} y={318}>
          .1
        </Note>
        <Note x={940} y={318}>
          .2
        </Note>

        <Node x={1016} y={296} w={112} h={112} title="fw01" lines={['firewall']} />
        <path className={styles.plain} d="M1072 268H1108V180H1156M1072 324H1108V414H1156" />

        <Zone x={1156} y={92} w={180} h={150} tone="server" title="Servers" net="10.20.0.0/24" />
        <Node x={1246} y={196} w={146} title="DNS01" lines={['10.20.0.10', 'DNS, DHCP']} />
        <Zone x={1156} y={346} w={180} h={150} tone="server" title="Web" net="10.20.4.0/24" />
        <Node x={1246} y={450} w={146} title="LMS01" lines={['10.20.4.32', 'port 443']} />
        <Note x={1106} y={168}>
          10.20.0.1
        </Note>
        <Note x={1106} y={438}>
          10.20.4.1
        </Note>

        <List
          x={24}
          title="Routes"
          rows={[
            'rt01: 10.20.0.0/24 and 10.20.4.0/24 go to 10.20.255.2',
            'fw01: 10.20.8.0/24 and 10.20.12.0/24 go to 10.20.255.1',
          ]}
        />
        <List
          x={504}
          title="DHCP on DNS01"
          rows={[
            'Room 12: 10.20.12.5 to .60',
            'Staff: 10.20.8.50 to .120',
            'DNS server 10.20.0.10, mask 255.255.255.0',
          ]}
        />
        <List
          x={920}
          title="fw01 lets in, from both rooms"
          rows={[
            'ping, to anything',
            'DNS and DHCP to DNS01',
            'port 443 to LMS01, as lms.centre.test',
            'nothing else',
          ]}
        />
      </svg>
    </div>
  );
}

function Zone({
  x,
  y,
  w,
  h,
  tone,
  title,
  net,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tone: 'room' | 'staff' | 'server';
  title: string;
  net: string;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} className={styles.zone} data-tone={tone} />
      <text x={x + 16} y={y + 30} fontSize={17} fontWeight={600}>
        {title}
      </text>
      <text x={x + 16} y={y + 52} fontSize={15} className={styles.mono}>
        {net}
      </text>
    </g>
  );
}

function Node({
  x,
  y,
  w = 162,
  h = 62,
  title,
  lines,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  title: string;
  lines: string[];
}) {
  const top = y - ((lines.length + 1) * 18) / 2 + 14;
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={6} className={styles.node} />
      <text
        x={x}
        y={top}
        textAnchor="middle"
        fontSize={16}
        fontWeight={600}
        className={styles.mono}
      >
        {title}
      </text>
      {lines.map((line, i) => (
        <text key={line} x={x} y={top + 18 * (i + 1)} textAnchor="middle" fontSize={13.5}>
          {line}
        </text>
      ))}
    </g>
  );
}

const Note = ({ x, y, children }: { x: number; y: number; children: ReactNode }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={13.5} className={styles.mono}>
    {children}
  </text>
);

const List = ({ x, title, rows }: { x: number; title: string; rows: string[] }) => (
  <g>
    <text x={x} y={560} fontSize={16} fontWeight={600}>
      {title}
    </text>
    {rows.map((row, i) => (
      <text key={row} x={x} y={586 + i * 24} fontSize={14.5}>
        {row}
      </text>
    ))}
  </g>
);
