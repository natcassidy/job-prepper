import {
  type Handout,
  type Leg,
  type Moved,
  type Sent,
  type Trip,
  ttl as usual,
  type Wire,
} from '../../net/flow';
import {
  type DeviceId,
  type End,
  healthy,
  isHost,
  isPassive,
  isRouter,
  names,
  nic,
  type Service,
} from '../../net/net';

/** One moment on the way: what moves over which cables, and what's written on it. */
export interface Step {
  paths: Wire[][]; // more than one is a broadcast
  at: DeviceId; // where it is afterwards
  where: End; // and at which socket, for when it doesn't move
  title: string;
  says: string;
  head: { name: string; value: string }[];
  reply?: true;
  stop?: true;
}

const inside = (service: Service, reply: boolean, start: DeviceId) => {
  switch (service) {
    case 'Ping':
      return reply ? 'ICMP echo reply' : 'ICMP echo request';
    case 'DNS':
      return reply ? 'DNS answer, from UDP 53' : 'DNS question, to UDP 53';
    case 'DHCP':
      if (reply) return 'DHCP answer';
      return `DHCP request${isRouter(start) ? ', passed on by the router' : ''}`;
    case 'HTTPS':
      return reply ? 'TCP from port 443' : 'TCP to port 443';
    default:
      return `TCP ${reply ? 'from' : 'to'} port ${service.replace('TCP ', '')}`;
  }
};

const called = ({ device }: End) => (isPassive(device) ? 'the patch panel' : names[device]);

function along(leg: Leg, i: number, to: string): string {
  const switched = leg.wires.some((wire) => wire.to.device === 'sw01');
  const trunk = leg.wires.find(({ vlan }) => vlan);
  const tagged = trunk?.vlan;
  const between = [
    switched ? 'The switch reads only the MAC address and the VLAN.' : '',
    tagged && trunk
      ? `The cable between ${called(trunk.from)} and ${called(trunk.to)} is a trunk. It carries more than one VLAN, so the frame has a tag: VLAN ${tagged}.`
      : '',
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

function oneWay(
  trip: Trip,
  source: string,
  to: string,
  service: Service,
  reply: boolean,
  own: { ttl?: number; inside?: string } = {},
): Step[] {
  const start = trip.path[0] ?? 'teach';
  const mark = reply ? { reply: true as const } : {};
  const full = own.ttl ?? usual(start);
  const ip = (hops: number) => [
    { name: 'IP', value: `${source || '?'} → ${to}` },
    { name: 'TTL', value: String(full - hops) },
    { name: 'Inside', value: own.inside ?? inside(service, reply, start) },
  ];
  const { end } = trip;
  // Two rounds of a loop say as much as thirty.
  const legs = end.is === 'loop' ? trip.legs.slice(0, LOOP) : trip.legs;
  const steps = legs.map((leg, i): Step => {
    const tag = leg.wires.find(({ vlan }) => vlan)?.vlan;
    return {
      paths: [leg.wires],
      at: leg.to,
      where: { device: leg.to, port: leg.at.port },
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
  const where = steps.at(-1)?.where ?? (isHost(start) ? nic(start) : { device: start, port: '1' });
  if (end.is === 'arrived') return steps;
  if (end.is === 'no neighbour') {
    return [
      ...steps,
      {
        paths: trip.asked ?? [],
        at: last,
        where,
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
        where,
        title: 'It goes around in a circle',
        says: 'Each router takes 1 off the TTL. When nothing is left, the router that has it throws it away. Without a TTL it would never stop.',
        head: ip(full).slice(0, 2),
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
      where,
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
export function stepsOf(all: Moved[]): Step[] {
  return all.flatMap((sent) => ('handout' in sent ? handout(sent) : roundTrip(sent)));
}

function roundTrip({ service, to, asked, ttl, report, silent }: Sent): Step[] {
  const { there, back, refused } = asked;
  const out = oneWay(there, there.source, to, service, false, ttl === undefined ? {} : { ttl });
  const [first] = out;
  const last = out.at(-1);
  if (first && ttl !== undefined) {
    first.says = `This one goes out with a TTL of ${ttl}, so it may make ${ttl === 1 ? 'one hop' : `${ttl} hops`}. ${first.says}`;
  }
  if (last && report?.says.startsWith('Time Exceeded')) {
    last.says += ` That uses up its TTL, so ${names[last.at]} throws it away and says so.`;
  }
  if (report) {
    const { trip, says } = report;
    const inside = `ICMP: ${says}`;
    return [...out, ...oneWay(trip, trip.source, there.source, service, true, { inside })];
  }
  if (silent && last) {
    const { at, where, head } = last;
    return [
      ...out,
      {
        paths: [],
        at,
        where,
        title: `${names[at]} doesn’t answer`,
        says: 'The request got there, and nothing comes back. The reason is on that server.',
        head: head.filter(({ name }) => name !== 'MAC' && name !== 'VLAN tag'),
        stop: true,
      },
    ];
  }
  if (!back) return out;
  const home = oneWay(back, to, there.source, service, true);
  const [answer] = home;
  if (answer && refused) {
    answer.says = `Nothing there listens on that port, and it says so. ${answer.says}`;
  }
  return [...out, ...home];
}

/** Getting an address: between the computer and the router there's no address to send to yet. */
function handout(sent: Handout): Step[] {
  const { id, paths } = sent;
  const me = names[id];
  const mine = healthy().hosts[id].mac;
  const tag = paths.flat().find(({ vlan }) => vlan)?.vlan;
  const marked = { name: 'VLAN tag', value: tag ? `${tag}, on the trunk` : 'none' };
  if (sent.handout === 'ask') {
    const { by, had } = sent;
    const why = had
      ? 'The server didn’t answer it directly, so now it asks everyone in its VLAN (DHCP).'
      : 'It has no address to send from yet, so it asks everyone in its VLAN (DHCP).';
    return [
      {
        paths,
        at: by ?? id,
        where: nic(id),
        title: `${me} asks everyone for an address`,
        says: by
          ? `${why} ${names[by]} hears it, and passes it on to the DHCP server.`
          : `${why} This is as far as it gets, and nobody answers.`,
        head: [
          { name: 'MAC', value: `${mine} → FF-FF-FF-FF-FF-FF` },
          marked,
          { name: 'IP', value: `${had ?? '0.0.0.0'} → 255.255.255.255` },
          {
            name: 'Inside',
            value: had ? `DHCP: can I keep ${had}?` : 'DHCP: can I have an address?',
          },
        ],
        ...(!by && { stop: true as const }),
      },
    ];
  }
  const { by, mac, ip, kept } = sent;
  return [
    {
      paths,
      at: id,
      where: nic(id),
      title: `${names[by]} to ${me}`,
      says: kept
        ? `${me} asked to keep its address, and this is the yes. The mask, the gateway and the DNS server come with it again. With a lease that’s still good, there’s no offer first.`
        : `${me} takes ${ip}, and the mask, the gateway and the DNS server that come with it. This shows one question and one answer. A real one has two of each: an offer first, and then a yes.`,
      head: [
        { name: 'MAC', value: `${mac} → ${mine}` },
        marked,
        { name: 'Inside', value: `DHCP: you can ${kept ? 'keep' : 'have'} ${ip}` },
      ],
      reply: true,
    },
  ];
}

/** What it was that went over the cables, in a few words. */
export function nameOf(all: Moved[]): string {
  const each = all.map((sent) => {
    if ('handout' in sent || sent.service === 'DHCP') return 'DHCP, for an address';
    const { service, to, ttl } = sent;
    if (ttl !== undefined) return `tracert to ${to}`;
    const what = service === 'Ping' ? 'ping' : service === 'HTTPS' ? 'port 443' : service;
    return `${what.replace('TCP', 'port')} to ${to}`;
  });
  return [...new Set(each)].join(', then ');
}
