import { type Leg, type Sent, type Trip, ttl, type Wire } from '../../net/flow';
import { type DeviceId, isRouter, names, type Service } from '../../net/net';

/** One moment on the way: what moves over which cables, and what's written on it. */
export interface Step {
  paths: Wire[][]; // more than one is a broadcast
  at: DeviceId; // where it is afterwards
  title: string;
  says: string;
  head: { name: string; value: string }[];
  reply?: true;
  stop?: true;
}

const inside = (service: Service, reply: boolean) => {
  switch (service) {
    case 'Ping':
      return reply ? 'ICMP echo reply' : 'ICMP echo request';
    case 'DNS':
      return reply ? 'DNS answer, from UDP 53' : 'DNS question, to UDP 53';
    case 'DHCP':
      return reply ? 'DHCP answer' : 'DHCP request, passed on by the router';
    case 'HTTPS':
      return reply ? 'TCP from port 443' : 'TCP to port 443';
    default:
      return `TCP ${reply ? 'from' : 'to'} port ${service.replace('TCP ', '')}`;
  }
};

function along(leg: Leg, i: number, to: string): string {
  const switched = leg.wires.some((wire) => wire.to.device === 'sw01');
  const tagged = leg.wires.find(({ vlan }) => vlan)?.vlan;
  const between = [
    switched ? 'The switch reads only the MAC address and the VLAN.' : '',
    tagged ? `On the trunk the frame carries a tag: VLAN ${tagged}.` : '',
  ];
  const direct = leg.at.ip === to;
  const first =
    i > 0
      ? `${names[leg.from]} finds ${to} in its routes and passes it on. New MAC addresses, same IP addresses.`
      : direct
        ? `${to} is in its own network, so ${names[leg.from]} sends it straight there.`
        : isRouter(leg.from)
          ? `${to} is in another network. ${names[leg.from]} finds it in its routes and sends it to ${leg.at.ip}.`
          : `${to} is in another network, so ${names[leg.from]} hands it to its gateway, ${leg.at.ip}.`;
  return [first, ...between].filter(Boolean).join(' ');
}

const LOOP = 5;

function oneWay(trip: Trip, source: string, to: string, service: Service, reply: boolean): Step[] {
  const start = trip.path[0] ?? 'teach';
  const mark = reply ? { reply: true as const } : {};
  const ip = (hops: number) => [
    { name: 'IP', value: `${source || '?'} → ${to}` },
    { name: 'TTL', value: String(ttl(start) - hops) },
    { name: 'Inside', value: inside(service, reply) },
  ];
  const { end } = trip;
  // Two rounds of a loop say as much as thirty.
  const legs = end.is === 'loop' ? trip.legs.slice(0, LOOP) : trip.legs;
  const steps = legs.map((leg, i): Step => {
    const tag = leg.wires.find(({ vlan }) => vlan)?.vlan;
    return {
      paths: [leg.wires],
      at: leg.to,
      title: `${names[leg.from]} to ${names[leg.to]}`,
      says: along(leg, i, to),
      head: [
        { name: 'MAC', value: `${leg.out.mac} → ${leg.at.mac}` },
        { name: 'VLAN tag', value: tag ? `${tag}, on the trunk` : 'none' },
        ...ip(i),
      ],
      ...mark,
    };
  });
  const last = legs.at(-1)?.to ?? start;
  if (end.is === 'arrived') return steps;
  if (end.is === 'no neighbour') {
    return [
      ...steps,
      {
        paths: trip.asked ?? [],
        at: last,
        title: `${names[last]} asks: who has ${end.missing}?`,
        says: 'An ARP broadcast. Everyone on that network hears it, and nobody answers. Without a MAC address to send to, the packet never leaves.',
        head: [
          { name: 'MAC', value: 'to FF-FF-FF-FF-FF-FF, everyone' },
          { name: 'Inside', value: `ARP: who has ${end.missing}?` },
        ],
        stop: true,
        ...mark,
      },
    ];
  }
  if (end.is === 'loop') {
    return [
      ...steps,
      {
        paths: [],
        at: last,
        title: 'It goes around in a circle',
        says: 'Each router takes 1 off the TTL. When nothing is left, the router that has it throws it away. Without a TTL it would never stop.',
        head: [...ip(ttl(start)).slice(0, 2)],
        stop: true,
        ...mark,
      },
    ];
  }
  // Where it stops is worth seeing. Why is for them to find on that device.
  return [
    ...steps,
    {
      paths: [],
      at: last,
      title: steps.length === 0 ? `Nothing leaves ${names[last]}` : `It stops at ${names[last]}`,
      says:
        steps.length === 0
          ? `${names[last]} has no way to send this at all.`
          : `${reply ? 'The answer' : 'It'} gets to ${names[last]} and goes no further. The reason is on that device.`,
      head: ip(Math.max(0, steps.length - 1)), // it was never passed on from here
      stop: true,
      ...mark,
    },
  ];
}

/** Everything that the last command or page sent, there and back. */
export function stepsOf(all: Sent[]): Step[] {
  return all.flatMap(({ service, to, asked: { there, back, refused } }) => {
    const out = oneWay(there, there.source, to, service, false);
    if (!back) return out;
    const home = oneWay(back, to, there.source, service, true);
    const [first] = home;
    if (first && refused) {
      home[0] = {
        ...first,
        says: `Nothing there listens on that port, and it says so. ${first.says}`,
      };
    }
    return [...out, ...home];
  });
}

export const nameOf = ({ service, to }: Sent) =>
  `${service === 'Ping' ? 'ping' : service === 'HTTPS' ? 'port 443' : service.replace('TCP', 'port')} to ${to}`;
