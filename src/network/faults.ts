import type { HostId, Net } from './net';

/**
 * SPOILERS. What's wrong in each call. The facts behind them are in docs/tickets/network.md.
 *
 * Each call is a kind of fault, and a kind has several places it can happen. The first is the one
 * the call describes. The others come up when a call is played again, and in “Another call”.
 */
export interface Fault {
  title: string;
  who: string;
  says: string; // the caller. It fits what they'd see, and never says where to look
  change: (net: Net) => void;
  hints: [string, string, string]; // where to look, then at what, then what's wrong with it
  was: string;
  trail: Clue[]; // a short way to it
  prevent: string;
}

/** One step of the way. With a command, what it `shows` is checked against what it really prints. */
export interface Clue {
  on?: HostId;
  type?: string;
  shows?: string;
  says: string;
}

type Desk = (typeof at)[keyof typeof at];

/** What the words need to know about each computer people sit at. */
const at = {
  teach: {
    id: 'teach',
    name: 'RM12-TEACH',
    pc: 'The teaching PC in Room 12',
    who: 'Dana, in Room 12',
    ip: '10.20.12.5',
    port: '3',
    cable: '12-03',
    vlan: 12,
    room: 'Room 12',
    network: '10.20.12.0',
    way: '10.20.12.1',
    peer: 'student',
    fine: 'The student PC beside it is fine.',
  },
  student: {
    id: 'student',
    name: 'RM12-01',
    pc: 'The first student PC in Room 12',
    who: 'Priya, in Room 12',
    ip: '10.20.12.20',
    port: '4',
    cable: '12-04',
    vlan: 12,
    room: 'Room 12',
    network: '10.20.12.0',
    way: '10.20.12.1',
    peer: 'teach',
    fine: 'The teaching PC beside it is fine.',
  },
  dana: {
    id: 'dana',
    name: 'LT-DANA',
    pc: 'My laptop',
    who: 'Dana, in the staff room',
    ip: '10.20.8.51',
    port: '6',
    cable: 'S-07',
    vlan: 8,
    room: 'the staff room',
    network: '10.20.8.0',
    way: '10.20.8.1',
    peer: 'student',
    fine: 'The PCs in Room 12 are fine.',
  },
} as const;

const { teach, student, dana } = at;
const site = '10.20.4.32';
const peer = ({ peer }: Desk) => at[peer];
const inRoom = ({ vlan }: Desk) => (vlan === 12 ? 'Room 12' : 'the staff room');
/** A computer two desks from the trouble that shares its switch, its VLAN and its gateway. */
const beside = ({ vlan }: Desk) => vlan === 12;

/** What somebody typed into a computer by hand, on top of what it had. */
function type(net: Net, { id }: Desk, typed: { gateway?: string; dns?: string; length?: number }) {
  const host = net.hosts[id];
  if (host.lease) host.typed = { ...host.lease, ...typed };
  delete host.lease;
  net.leases = net.leases.filter(({ name }) => name !== host.name);
}

function fill(net: Net, name: string, first: number, last: number, guests: number[]) {
  const scope = net.scopes.find((each) => each.name === name);
  if (!scope) return;
  const start = scope.network.replace(/\d+$/, '');
  scope.first = `${start}${first}`;
  scope.last = `${start}${last}`;
  net.leases.push(
    ...guests.map((guest, i) => ({
      ip: `${start}${guest}`,
      name: `VISITOR-${i + 1}`,
      mac: `00-00-5E-00-53-7${i + 1}`,
    })),
  );
}

// 1. A cable that has come out at the far end.
const loose = (desk: Desk, title: string, says: string): Fault => ({
  title,
  who: desk.who,
  says,
  change: (net) => {
    const cable = net.cables[desk.id];
    if (cable) cable.ends[1] = null;
  },
  hints: [
    'Start as close to the computer as you can. Does it have a connection at all?',
    `A light needs both ends of a cable. Look at the back of ${desk.name}, then follow the cable with the same label.`,
    `Cable ${desk.cable} isn’t plugged in at the switch. Plug it into port ${desk.port} of sw01.`,
  ],
  was: `Cable ${desk.cable} had come out of port ${desk.port} on the switch. With nothing at the far end, the light on the computer was off too.`,
  trail: [
    {
      on: desk.id,
      type: 'ipconfig',
      shows: 'Media disconnected',
      says: 'It said Media disconnected. That’s about the connection itself, so nothing further away mattered yet.',
    },
    {
      says: 'The cable was in at the computer, and its light was off. So the trouble was most likely at the other end, or in between.',
    },
    {
      says: `On sw01, port ${desk.port} was empty and cable ${desk.cable} was hanging loose.`,
    },
  ],
  prevent:
    'Label both ends of every cable, and use ones with a working clip. That’s how you found this one so quickly.',
});

// 2. A gateway that was typed in wrong.
const wrongGateway = (desk: Desk, gateway: string, title: string, says: string): Fault => ({
  title,
  who: desk.id === 'teach' ? student.who : desk.who,
  says,
  change: (net) => type(net, desk, { gateway }),
  hints: [
    beside(desk)
      ? 'One PC works and the one beside it doesn’t, on the same switch. Compare the two.'
      : 'Other computers can open it, and this one can’t. Compare its settings with one that works.',
    'Run ipconfig on both. Every computer’s gateway should be the router’s address on its own network. Is it?',
    `The gateway on ${desk.name} is ${gateway}, and nothing has that address. Put its settings back to automatic, or type ${desk.way}.`,
  ],
  was: `Somebody had typed in the computer’s settings by hand, with the wrong gateway: ${gateway} instead of ${desk.way}. It could talk to its own network, and had no way out of it.`,
  trail: [
    {
      on: desk.id,
      type: `ping ${desk.way}`,
      shows: `Reply from ${desk.way}`,
      says: 'The router answered, so the cable, the switch port and the computer’s own address were all right.',
    },
    {
      on: desk.id,
      type: `ping ${site}`,
      shows: `Reply from ${desk.ip}: Destination host unreachable`,
      says: 'The reply came from the computer’s own address: it couldn’t find its next hop.',
    },
    {
      on: desk.id,
      type: 'ipconfig',
      shows: gateway,
      says: `Its gateway was ${gateway}, and the router is ${desk.way}.`,
    },
  ],
  prevent:
    'Leave computers on automatic. When one needs a fixed address, reserve it on the DHCP server, so the gateway comes with it.',
});

// 3. A trunk that leaves out a VLAN.
const trunk = (cut: Desk, other: Desk, who: string, title: string, says: string): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    if (net.ports[8]) net.ports[8].trunk = [other.vlan];
  },
  hints: [
    `Everyone in ${inRoom(cut)} is out, and ${inRoom(other)} isn’t. What’s different about the way they take?`,
    `${cut.name} has a light and an address, and its gateway doesn’t answer. Look at what’s between it and rt01.`,
    `Port 8 of sw01 is a trunk, the way to rt01 for every VLAN, and it’s only set to carry VLAN ${other.vlan}. Let it carry VLAN ${cut.vlan} too.`,
  ],
  was: `The trunk from the switch to the router, on port 8, had been set to carry VLAN ${other.vlan} and not VLAN ${cut.vlan}. ${cut.vlan === 12 ? 'Room 12' : 'The staff room'} was cut off at the switch, while ${inRoom(other)} went out through the same cable.`,
  trail: [
    {
      on: cut.id,
      type: `ping ${cut.way}`,
      shows: 'Destination host unreachable',
      says: 'Its own gateway didn’t answer, so the trouble was between the computer and rt01.',
    },
    {
      on: other.id,
      type: `ping ${other.way}`,
      shows: `Reply from ${other.way}`,
      says: `${other.name} got through to the same router, over the same cable from the switch. So that cable was fine.`,
    },
    {
      says: `In sw01’s list of ports, the trunk on port 8 carried VLAN ${other.vlan} only. Its MAC address table had nothing from VLAN ${cut.vlan} on that port either.`,
    },
  ],
  prevent:
    'When you add a VLAN to a trunk, check that the ones already there are still on the list. Then test from one room on each.',
});

// 4. A DHCP scope with nothing left in it.
const noneLeft = (
  desk: Desk,
  scope: { name: string; first: number; last: number; guests: number[] },
  title: string,
  says: string,
): Fault => ({
  title,
  who: desk.who,
  says,
  change: (net) => {
    const host = net.hosts[desk.id];
    delete host.lease;
    net.leases = net.leases.filter(({ name }) => name !== host.name);
    fill(net, scope.name, scope.first, scope.last, scope.guests);
  },
  hints: [
    'The light is on, so the cable is all right. What address does the computer have, and where did it come from?',
    'An address that starts with 169.254 is one that Windows made up, because nobody gave it one. Who hands them out here?',
    `The DHCP server on dns01 has no addresses left in the scope ${scope.name}. Make its range longer. Then run ipconfig /renew on ${desk.name}.`,
  ],
  was: `The DHCP server had run out of addresses for ${inRoom(desk)}. The scope had ${scope.last - scope.first + 1}, and all of them were leased, ${scope.guests.length === 2 ? 'two' : 'most'} of them by visitors’ laptops. The computer got nothing, so Windows made up an address, and one like that can’t leave its own network.`,
  trail: [
    {
      on: desk.id,
      type: 'ipconfig',
      shows: '169.254.',
      says: 'The light was on, and the address started with 169.254. Windows makes up one like that when nobody hands one out.',
    },
    {
      on: desk.id,
      type: 'ipconfig /renew',
      shows: 'unable to contact your DHCP server',
      says: 'Asking again got no answer. The port was in the right VLAN, so the request had a way to the router.',
    },
    {
      says: `On dns01, the scope ${scope.name} had none free, and the list of leases showed who had them.`,
    },
  ],
  prevent:
    'Have the DHCP server warn you when a scope is nearly full, and put visitors in a network of their own. Removing a lease frees an address too, but only do that when its computer has really gone, or two can end up with the same one.',
});

// 5. No route back.
const noWayBack = (
  desk: Desk,
  other: Desk,
  wrong: string | null,
  who: string,
  title: string,
  says: string,
): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    const { routes } = net.routers.fw01;
    const mine = routes.findIndex(({ to }) => to === desk.network);
    const route = routes[mine];
    if (route && wrong) route.to = wrong;
    else routes.splice(mine, 1);
  },
  hints: [
    'Find out how far it gets. tracert shows each stop on the way.',
    `Every reply has to find its way back as well. Read the route tables at both ends of the silence, and look for the way to ${desk.network}.`,
    `${wrong ? `fw01 has a route to ${wrong}, a network that doesn’t exist, and none to ${desk.network}` : `fw01 has no route to ${desk.network}`}. Add one: ${desk.network}, prefix length 24, next hop 10.20.255.1.`,
  ],
  was: `fw01 had no route back to ${inRoom(desk)}. ${wrong ? `Somebody had typed ${wrong} instead of ${desk.network}.` : 'Somebody had removed it.'} Traffic from there arrived, and the replies had nowhere to go.`,
  trail: [
    {
      on: desk.id,
      type: `tracert ${site}`,
      shows: `${desk.way}\n  2     *`,
      says: 'It got an answer from rt01, and then silence.',
    },
    {
      on: other.id,
      type: `ping ${site}`,
      shows: `Reply from ${site}`,
      says: 'From the other room the same server answered. So the way there worked, for anyone fw01 could reply to.',
    },
    {
      says: `fw01’s route table had ${other.network} for ${inRoom(other)}, and nothing for ${desk.network}.`,
    },
  ],
  prevent:
    'After changing a route, test from every network that uses it. Routers that tell each other their routes, with a protocol such as OSPF, leave less to type.',
});

// 6. A port in the wrong VLAN.
const wrongVlan = (desk: Desk, to: string, title: string, says: string): Fault => {
  const moved = to !== desk.port;
  return {
    title,
    who: desk.who,
    says,
    change: (net) => {
      const [one, spare] = [net.ports[desk.port], net.ports[to]];
      if (one && spare && moved) {
        Object.assign(spare, { on: true, name: 'New' });
        Object.assign(one, { on: false, name: 'Spare', vlan: 1 });
        const cable = net.cables[desk.id];
        if (cable) cable.ends[1] = { device: 'sw01', port: to };
      } else if (one) one.vlan = 1;
      delete net.hosts[desk.id].lease;
    },
    hints: [
      'A light only means that something is at the other end. Which address does the computer have?',
      `It has no proper address, and ${peer(desk).name} does. Follow cable ${desk.cable} to the switch. Which VLAN is its port in, and which one is ${desk.room} meant to use?`,
      `Cable ${desk.cable} is in port ${to}, which is in VLAN 1. Put port ${to} in VLAN ${desk.vlan}. Then run ipconfig /renew on ${desk.name}, or take its cable out and put it back.`,
    ],
    was: `${moved ? `The cable had been moved to port ${to}, which was still in VLAN 1.` : `Port ${to} on the switch had been put in VLAN 1 instead of VLAN ${desk.vlan}.`} The light was on, but the computer was on a network by itself, with no router and nobody to hand out an address.`,
    trail: [
      {
        on: desk.id,
        type: 'ipconfig',
        shows: '169.254.',
        says: 'The address started with 169.254, so nobody had handed one out.',
      },
      {
        on: peer(desk).id,
        type: 'ipconfig /renew',
        shows: peer(desk).ip,
        says: `${peer(desk).name} asked again and got its address, so the DHCP server was answering. An address by itself doesn’t show that: a computer keeps the one it has for days.`,
      },
      {
        says: `Cable ${desk.cable} went to port ${to} of sw01. In the list of ports, that one was in VLAN 1, which nothing else uses.`,
      },
    ],
    prevent: moved
      ? 'Before you move cables, write down which port each one is in. After, compare the VLANs, and don’t go by the lights.'
      : 'After changing a switch, compare its list of ports with the plan. A light says nothing about the VLAN.',
  };
};

// 7. A rule that blocks, above the one that allows.
const blocks = (
  cut: { from: string[]; test: Desk; fine?: Desk; whose: string },
  rule: string,
  who: string,
  title: string,
  says: string,
): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    net.rules.unshift({
      name: rule,
      from: cut.from,
      to: [`${site}/32`],
      service: 'HTTPS',
      allow: false,
      on: true,
    });
  },
  hints: [
    'Does the server answer at all? Try ping, and then the port that a secure site uses.',
    'It answers a ping, and not port 443. Something on the way treats the two differently. What reads ports?',
    `fw01 has a rule called ${rule} at the top, which blocks ${cut.whose} from the site. Turn it off.`,
  ],
  was: `An old firewall rule, ${rule}, was still on. It blocked ${cut.whose} from the learning site on port 443, and stood above the rule that lets them in. On this firewall, the first rule that fits decides. Windows’ own firewall is different: there, a rule that blocks beats one that allows, wherever it’s listed.`,
  trail: [
    {
      on: cut.test.id,
      type: `ping ${site}`,
      shows: `Reply from ${site}`,
      says: 'The server answered a ping, so the way there and back was fine.',
    },
    {
      on: cut.test.id,
      type: `Test-NetConnection ${site} -Port 443`,
      shows: 'TcpTestSucceeded       : False',
      says: 'The port that a secure site uses gave no answer.',
    },
    ...(cut.fine
      ? [
          {
            on: cut.fine.id,
            type: `Test-NetConnection ${site} -Port 443`,
            shows: 'TcpTestSucceeded : True',
            says: 'From the other room it did, so the server was listening.',
          },
        ]
      : []),
    { says: 'fw01’s log of blocked traffic named the rule.' },
  ],
  prevent:
    'Give a temporary rule an end date, and put taking it out on the same list as putting it in.',
});

// 8. A switch port that's turned off.
const portOff = (desk: Desk, title: string, says: string): Fault => ({
  title,
  who: desk.who,
  says,
  change: (net) => {
    const port = net.ports[desk.port];
    if (port) port.on = false;
  },
  hints: [
    'Start as close to the computer as you can. Does it have a connection at all?',
    'Both ends of the cable are in, and there’s still no light. A light needs something live at both ends. What does the switch say about its port?',
    `Port ${desk.port} of sw01 is turned off. Turn it on.`,
  ],
  was: `Port ${desk.port} on the switch had been turned off in its settings. The cable was in at both ends, and a port that’s off is as dark as one with no cable.`,
  trail: [
    {
      on: desk.id,
      type: 'ipconfig',
      shows: 'Media disconnected',
      says: 'It said Media disconnected, as it would with the cable out.',
    },
    { says: `Cable ${desk.cable} was in at the computer, and in at port ${desk.port} of sw01.` },
    { says: `In sw01’s list of ports, port ${desk.port} said Turned off.` },
  ],
  prevent:
    'Turning off ports that nobody uses is good practice. Check that nobody does first: a port that’s dark today can be a computer that’s off.',
});

// 9. A DNS server that isn't there.
const wrongDns = (desk: Desk, title: string, says: string): Fault => ({
  title,
  who: desk.who,
  says,
  change: (net) => type(net, desk, { dns: '10.20.0.2' }),
  hints: [
    'Is it the way there that fails, or finding out where to go? Look the name up, here and on a computer that works.',
    `Elsewhere the name gets an answer, and here it doesn’t. Which DNS server does ${desk.name} ask? ipconfig /all shows it.`,
    `${desk.name} asks 10.20.0.2, and no DNS server has that address. Put its settings back to automatic, or type 10.20.0.10 as its DNS server.`,
  ],
  was: 'Somebody had typed in the computer’s settings by hand, with a DNS server that doesn’t exist: 10.20.0.2 instead of 10.20.0.10. The way to the site was fine. It only couldn’t find out where the site was.',
  trail: [
    {
      on: desk.id,
      type: 'nslookup lms.centre.test',
      shows: 'DNS request timed out',
      says: 'The name got no answer. It was asking 10.20.0.2.',
    },
    {
      on: peer(desk).id,
      type: 'nslookup lms.centre.test',
      shows: site,
      says: `A computer that worked asked 10.20.0.10, and got ${site}.`,
    },
    {
      on: desk.id,
      type: `ping ${site}`,
      shows: `Reply from ${site}`,
      says: 'By that address the server answered. So the cable, the gateway and the routes were all right, and only the DNS server was wrong.',
    },
  ],
  prevent:
    'Leave computers on automatic, so the DNS server comes with the address. Then moving it means one change in one place.',
});

// 10. A name that points to the wrong place.
const wrongRecord = (ip: string, who: string, title: string, says: string): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    net.records['lms.centre.test'] = ip;
  },
  hints: [
    'It’s the same for everyone, so it isn’t one computer. Is the site down, or is everyone looking in the wrong place?',
    'Look the name up. Then compare the answer with the address that lms01 really has.',
    `The DNS record for lms.centre.test on dns01 is ${ip}, and lms01 is ${site}. Change the record.`,
  ],
  was: `The DNS record for the site had the wrong address: ${ip} instead of ${site}. Everyone who looked it up was sent to an address where nothing answers.`,
  trail: [
    {
      on: 'student',
      type: 'nslookup lms.centre.test',
      shows: ip,
      says: `The name had an answer: ${ip}.`,
    },
    {
      on: 'student',
      type: `ping ${ip}`,
      shows: 'Destination host unreachable',
      says: 'The firewall, which is on that network, couldn’t find anything with that address.',
    },
    {
      on: 'lms01',
      type: 'ipconfig',
      shows: site,
      says: `On the server itself, the address was ${site}.`,
    },
  ],
  prevent:
    'When a server gets a new address, change its record in the same piece of work, and look the name up afterwards. Computers keep an answer for a while, so at work some would go on to the old address until it ran out, or until somebody ran ipconfig /flushdns on them.',
});

type Middle = {
  cable: string;
  label: string;
  end: 0 | 1;
  where: string; // the socket it came out of
  between: string;
};

// 11. A cable in the middle.
const middle = (
  { cable, label, end, where, between }: Middle,
  clue: { type: string; shows: string; says: string },
  who: string,
  title: string,
  says: string,
): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    const it = net.cables[cable];
    if (it) it.ends[end] = null;
  },
  hints: [
    'It’s the same for everyone, so look at what everyone shares. How far does each of them get?',
    'See which device answers last. Then look at its lights, and at the cable that goes on from there. A switch never answers a ping, so look at its lights as well.',
    `Cable ${label}, between ${between}, has come out of ${where}. Plug it in again.`,
  ],
  was: `Cable ${label}, between ${between}, had come out of ${where}. Everything past that point was out of reach, for everyone.`,
  trail: [
    { on: 'student', ...clue },
    {
      says: `Looking at the sockets, the light for ${label} was off at both ends. At ${where}, the cable was hanging loose.`,
    },
  ],
  prevent:
    'Tie cables back so they don’t hang in the way, and look at the lights before you close the cabinet. A second path can keep everyone working while one is out, but it has to be set up for that. An extra cable by itself can make a loop, and bring the whole network down.',
});

// 12. A mask that makes the network look bigger than it is.
const wrongMask = (desk: Desk, title: string, says: string): Fault => ({
  title,
  who: desk.who,
  says,
  change: (net) => type(net, desk, { length: 16 }),
  hints: [
    'It has the right gateway, and the gateway answers. Does the computer use it, though? Try something further away.',
    `Run ipconfig on ${desk.name} and on ${peer(desk).name}, and compare every line. The mask says which addresses are on the computer’s own network.`,
    `The mask on ${desk.name} is 255.255.0.0, so it takes the servers for neighbours. Put its settings back to automatic, or type 255.255.255.0.`,
  ],
  was: 'Somebody had typed in the computer’s settings by hand, with the mask 255.255.0.0 instead of 255.255.255.0. To this computer, everything that starts with 10.20 was right next door. So it called out for the servers on its own network, and never handed that traffic to the gateway. Websites outside don’t start with 10.20, so those can still open. That makes this one confusing at work.',
  trail: [
    {
      on: desk.id,
      type: `ping ${desk.way}`,
      shows: `Reply from ${desk.way}`,
      says: 'The gateway answered.',
    },
    {
      on: desk.id,
      type: `ping ${site}`,
      shows: `Reply from ${desk.ip}: Destination host unreachable`,
      says: 'The computer itself said that it couldn’t find the server. It never asked the gateway.',
    },
    {
      on: desk.id,
      type: 'ipconfig',
      shows: '255.255.0.0',
      says: `The mask was 255.255.0.0. On ${peer(desk).name} it was 255.255.255.0.`,
    },
  ],
  prevent:
    'Leave computers on automatic, so the mask comes with the address. Some routers answer on behalf of the far network, which is called proxy ARP. That hides a mistake like this one until somebody turns it off, or puts in a router that doesn’t do it.',
});

// 13. A router that doesn't know the way there.
const noWayThere = (
  to: string,
  wrong: string | null,
  test: { ip: string; name: string },
  who: string,
  title: string,
  says: string,
): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    const { routes } = net.routers.rt01;
    const it = routes.findIndex((each) => each.to === to);
    const route = routes[it];
    if (route && wrong) route.to = wrong;
    else routes.splice(it, 1);
  },
  hints: [
    'It’s the same for everyone. Try each server by its address, and read who sends the reply.',
    `The reply about ${test.ip} comes from the gateway, and says that the network can’t be reached. A router says that when it has no route.`,
    `rt01 has no route to ${to}${wrong ? `. It has one to ${wrong}, which doesn’t exist` : ''}. Add one: ${to}, prefix length 24, next hop 10.20.255.2.`,
  ],
  was: `rt01 had no route to ${to}, the network with ${test.name} in it. ${wrong ? `Somebody had typed ${wrong} instead.` : 'Somebody had removed it.'} It dropped the traffic, and said so to whoever sent it.`,
  trail: [
    {
      on: 'student',
      type: `ping ${test.ip}`,
      shows: 'Reply from 10.20.12.1: Destination net unreachable',
      says: 'The gateway itself replied: it knew no way to that network.',
    },
    {
      on: 'student',
      type: `tracert ${test.ip}`,
      shows: '10.20.12.1  reports: Destination net unreachable',
      says: 'It stopped at the first router, so there was nothing to look for further on.',
    },
    {
      says: `rt01’s route table had nothing for ${to}. Some routers say host here and not net, so read the table before you decide.`,
    },
  ],
  prevent:
    'Save a router’s settings and its route table before each change, and compare both afterwards.',
});

// 14. Nothing that lets them in.
const ruleOff = (
  rule: 'Learning site' | 'DNS',
  clue: Clue[],
  who: string,
  title: string,
  says: string,
): Fault => ({
  title,
  who,
  says,
  change: (net) => {
    const it = net.rules.find(({ name }) => name === rule);
    if (it) it.on = false;
  },
  hints: [
    'It’s the same for everyone, and a ping gets through to both servers. What gets no answer?',
    'One kind of traffic is stopped and the rest isn’t. Read what fw01 has denied lately, and which rule decided.',
    `The rule ${rule} on fw01 is turned off, so nothing lets that traffic in. Turn it on.`,
  ],
  was: `The firewall rule ${rule} had been turned off. No other rule fitted that traffic, and this firewall, like many, denies what no rule allows.`,
  trail: [
    ...clue,
    {
      says: 'fw01’s log said that Everything else had denied it. That’s the last line, for traffic that no rule fits.',
    },
    { says: `In the list of rules, ${rule} was off.` },
  ],
  prevent:
    'Before you turn a rule off, look in the log for what still uses it. Then leave it off for longer than the longest gap between two uses, such as a month or a term, before you remove it.',
});

const room12 = '10.20.12.0/24';
const staff = '10.20.8.0/24';

const siteRefused: Clue[] = [
  {
    on: 'student',
    type: `ping ${site}`,
    shows: `Reply from ${site}`,
    says: 'The server answered a ping, so the way there and back was fine.',
  },
  {
    on: 'student',
    type: `Test-NetConnection ${site} -Port 443`,
    shows: 'TcpTestSucceeded       : False',
    says: 'The port that a secure site uses gave no answer.',
  },
];

const namesRefused: Clue[] = [
  {
    on: 'student',
    type: 'nslookup lms.centre.test',
    shows: 'DNS request timed out',
    says: 'The name got no answer from 10.20.0.10.',
  },
  {
    on: 'student',
    type: 'ping 10.20.0.10',
    shows: 'Reply from 10.20.0.10',
    says: 'The DNS server answered a ping, so the way there and back was fine.',
  },
];

/** Every kind of fault, by the call that introduces it. */
export const faults: Record<string, [Fault, ...Fault[]]> = {
  'call-1': [
    loose(
      teach,
      'The teaching PC says there’s no internet',
      'The teaching PC in Room 12 says there’s no internet. The student PCs are fine. My class is at ten.',
    ),
    loose(
      student,
      'One student PC is offline',
      'The first student PC in Room 12 says it isn’t connected. The teaching PC beside it is fine. It was working at lunch.',
    ),
    loose(
      dana,
      'My laptop says there’s no internet',
      'My laptop says there’s no internet, at my own desk in the staff room. I took it home last night and plugged it in again this morning.',
    ),
  ],
  'call-2': [
    wrongGateway(
      teach,
      '10.20.12.254',
      'The PC next to mine is fine',
      'The learning site doesn’t open on the teaching PC. The student PC beside it is fine. Somebody was in its settings yesterday, to get a printer going.',
    ),
    wrongGateway(
      student,
      '10.20.12.11',
      'One student PC can’t open the site',
      'The learning site doesn’t open on the first student PC in Room 12. The teaching PC is fine. A student was trying to help and clicked through some settings.',
    ),
    wrongGateway(
      dana,
      '10.20.8.254',
      'The site won’t open on my laptop',
      'The learning site won’t open on my laptop since somebody went through its settings to get a projector going. The PCs in Room 12 are fine.',
    ),
  ],
  'call-3': [
    trunk(
      teach,
      dana,
      'Marcus, in the staff room',
      'Nobody in Room 12 can get to anything',
      'Nobody in Room 12 can get to anything. I’m in the staff room and it all works for me. They were adding something to the switch last night. The PCs were left on.',
    ),
    trunk(
      dana,
      teach,
      'Dana, in the staff room',
      'Nothing works in the staff room',
      'Nothing opens in the staff room. My class in Room 12 is working away without any trouble. Somebody was at the switch last night. My laptop was left on.',
    ),
  ],
  'call-4': [
    noneLeft(
      teach,
      { name: 'Room 12', first: 20, last: 31, guests: [30, 31] },
      'First day back, and it won’t connect',
      'First day back after the break, and the teaching PC in Room 12 won’t connect. The student PCs were on before I got here, and they’re fine.',
    ),
    noneLeft(
      dana,
      { name: 'Staff', first: 64, last: 70, guests: [65, 66, 67, 68, 69] },
      'My laptop won’t connect today',
      'My laptop won’t connect in the staff room. We have visitors here all week, and they were in before me. Room 12 is fine.',
    ),
  ],
  'call-5': [
    noWayBack(
      teach,
      dana,
      '10.20.21.0',
      'Priya, in Room 12',
      'Nothing opens, and nobody touched it',
      'Nothing opens on either PC in Room 12. The staff room is fine. Nobody has touched anything in here, I promise.',
    ),
    noWayBack(
      dana,
      student,
      '10.20.80.0',
      'Marcus, in the staff room',
      'The staff room can’t open anything',
      'Nothing opens in the staff room, on any laptop. Room 12 is fine. Nobody has touched anything in here.',
    ),
    noWayBack(
      student,
      dana,
      null,
      'Priya, in Room 12',
      'Room 12 can’t open anything',
      'Nothing opens on any PC in Room 12, since some work on the network last night. The staff room is fine.',
    ),
  ],
  'call-6': [
    wrongVlan(
      teach,
      '5',
      'It was working before they tidied up',
      'The teaching PC in Room 12 was working before they tidied up the wiring. Now it isn’t. The PC beside it is fine.',
    ),
    wrongVlan(
      student,
      '2',
      'One PC didn’t come back',
      'They tidied up the wiring for Room 12, and the first student PC didn’t come back. The teaching PC beside it is fine.',
    ),
    wrongVlan(
      dana,
      '6',
      'My laptop has a connection and nothing opens',
      'My laptop in the staff room has a light at the back, and nothing opens. I plugged it in this morning, and somebody was changing things on the switch last night. Room 12 is fine.',
    ),
  ],
  'call-7': [
    blocks(
      { from: [room12], test: teach, fine: dana, whose: 'Room 12' },
      'Exam week',
      'Marcus, in the staff room',
      'It’s only the learning site',
      'Room 12 can’t open the learning site. It spins for ages and gives up. It opens for me in the staff room.',
    ),
    blocks(
      { from: [staff], test: dana, fine: teach, whose: 'the staff room' },
      'Holiday',
      'Dana, in the staff room',
      'The site gives up on my laptop',
      'The learning site spins and gives up on my laptop, and on everyone else’s in the staff room. It opens in Room 12.',
    ),
    blocks(
      { from: [], test: student, whose: 'everyone' },
      'Maintenance',
      'Marcus, in the staff room',
      'It spins and gives up, everywhere',
      'The learning site spins for ages and gives up, in the staff room and in Room 12. They did some work on it at the weekend.',
    ),
  ],
  'call-8': [
    portOff(
      student,
      'The cable looks fine to me',
      'The first student PC in Room 12 says there’s no internet. I looked at the back, and the cable is in. The teaching PC is fine.',
    ),
    portOff(
      teach,
      'The teaching PC has been dark all week',
      'The teaching PC in Room 12 was off all of last week. Now it says there’s no internet. The student PC is fine.',
    ),
    portOff(
      dana,
      'My desk has no connection',
      'I’m back from leave, and my laptop says there’s no internet at my own desk. Room 12 is fine.',
    ),
  ],
  'call-9': [
    wrongDns(
      dana,
      'My laptop can’t open the learning site',
      'My laptop can’t open the learning site since a friend changed some settings to make it faster. It opens on the PCs in Room 12.',
    ),
    wrongDns(
      teach,
      'The teaching PC can’t open the site',
      'The teaching PC in Room 12 can’t open the learning site. It was working before the holidays, and somebody had it open for repairs. The student PC is fine.',
    ),
    wrongDns(
      student,
      'One student PC says no internet',
      'The first student PC in Room 12 says there’s no internet when I open the learning site. The teaching PC beside it is fine.',
    ),
  ],
  'call-10': [
    wrongRecord(
      '10.20.4.15',
      'Marcus, in the staff room',
      'Is the learning site down?',
      'Is the learning site down? It doesn’t open for me, or for anyone in Room 12. The people who look after the server say it’s running.',
    ),
    wrongRecord(
      '10.20.4.23',
      'Priya, in Room 12',
      'Nobody can open the learning site',
      'Nobody can open the learning site, here or in the staff room. I’m told the server is on and nothing is wrong with it.',
    ),
  ],
  'call-11': [
    middle(
      {
        cable: 'lms',
        label: 'SR-3',
        end: 0,
        where: 'port 3 of fw01',
        between: 'fw01 and lms01',
      },
      {
        type: `tracert ${site}`,
        shows: '10.20.255.2  reports: Destination net unreachable',
        says: 'It got as far as the firewall, which said that it couldn’t reach that network. A network it’s plugged into is only there while its light is on.',
      },
      'Priya, in Room 12',
      'It’s down in both rooms',
      'The learning site is down in both rooms. There were people working in the server room this morning.',
    ),
    middle(
      {
        cable: 'core',
        label: 'SR-1',
        end: 0,
        where: 'port 2 of rt01',
        between: 'rt01 and fw01',
      },
      {
        type: `ping ${site}`,
        shows: 'Reply from 10.20.12.1: Destination net unreachable',
        says: 'The gateway replied that it couldn’t reach that network, so everything up to rt01 was fine.',
      },
      'Marcus, in the staff room',
      'Everything stopped at once',
      'Everything stopped at once, for the staff room and for Room 12. Somebody was fetching something from the cupboard.',
    ),
    middle(
      {
        cable: 'up',
        label: 'UP-1',
        end: 1,
        where: 'port 1 of rt01',
        between: 'sw01 and rt01',
      },
      {
        type: 'ping 10.20.12.1',
        shows: 'Reply from 10.20.12.20: Destination host unreachable',
        says: 'The gateway didn’t answer. The PC beside it did, so the switch was working.',
      },
      'Dana, in Room 12',
      'Both rooms are cut off',
      'Nothing opens, in Room 12 or in the staff room. The cleaners were in the cupboard last night. The PCs were left on.',
    ),
  ],
  'call-12': [
    wrongMask(
      student,
      'It came back from repair like this',
      'The first student PC in Room 12 came back from repair, and it doesn’t open the learning site. The teaching PC is fine.',
    ),
    wrongMask(
      teach,
      'It stopped after they set it up again',
      'They set up the teaching PC in Room 12 again, and now nothing opens on it. The student PC beside it is fine.',
    ),
    wrongMask(
      dana,
      'My new laptop doesn’t open anything',
      'I was given this laptop yesterday, and nothing opens on it in the staff room. The PCs in Room 12 are fine.',
    ),
  ],
  'call-13': [
    noWayThere(
      '10.20.4.0',
      '10.20.40.0',
      { ip: site, name: 'lms01' },
      'Marcus, in the staff room',
      'It stopped last night, for all of us',
      'The learning site stopped opening last night, here and in Room 12. They were putting in a new router, and said that it all went well.',
    ),
    noWayThere(
      '10.20.0.0',
      null,
      { ip: '10.20.0.10', name: 'dns01' },
      'Priya, in Room 12',
      'It says no internet, everywhere',
      'It says there’s no internet, in Room 12 and in the staff room. Somebody was cleaning up old settings last night. The PCs were left on.',
    ),
  ],
  'call-14': [
    ruleOff(
      'Learning site',
      siteRefused,
      'Dana, in Room 12',
      'It was fine until this morning',
      'The learning site was fine until this morning. Now it spins and gives up, here and in the staff room.',
    ),
    ruleOff(
      'DNS',
      namesRefused,
      'Marcus, in the staff room',
      'Suddenly no internet, says everyone',
      'Everyone’s computer says there’s no internet when they open the learning site. It started this morning, in both rooms.',
    ),
  ],
};
