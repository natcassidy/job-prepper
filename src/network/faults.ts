import type { HostId, Net } from './net';

/** SPOILERS. What's wrong in each call. The facts behind them are in docs/tickets/network.md. */
export interface Fault {
  id: string;
  says: string; // the caller. It fits what they'd see, and never says where to look
  at: HostId; // the computer they're on, where the site has to open again
  change: (net: Net) => void;
  hints: [string, string, string]; // where to look, then at what, then what's wrong with it
  was: string;
  trail: string[]; // a short way to it
  prevent: string;
}

const room12 = '10.20.12.0/24';

export const faults: Fault[] = [
  {
    id: 'call-1',
    says: 'The teaching PC in Room 12 says there’s no internet. The student PCs are fine. My class is at ten.',
    at: 'teach',
    change: (net) => {
      if (net.cables.teach) net.cables.teach.ends[1] = null;
    },
    hints: [
      'Start as close to the PC as you can. Does it have a connection at all?',
      'A light needs both ends of a cable. Look at the back of RM12-TEACH, then follow the cable with the same label.',
      'Cable 12-03 isn’t plugged in at the switch. Plug it into port 3 of sw01.',
    ],
    was: 'Cable 12-03 had come out of port 3 on the switch. With nothing at the far end, the light on the PC was off too.',
    trail: [
      'ipconfig on RM12-TEACH said Media disconnected. That’s about the cable, so nothing further away mattered yet.',
      'The cable was in at the PC, and its light was off. So the trouble was at the other end, or in between.',
      'On sw01, port 3 was empty and cable 12-03 was hanging loose.',
    ],
    prevent:
      'Label both ends of every cable, and use ones with a working clip. That’s how you found this one so quickly.',
  },
  {
    id: 'call-2',
    says: 'The learning site doesn’t open on the teaching PC. The student PC beside it is fine. Somebody was in its settings yesterday, to get a printer going.',
    at: 'teach',
    change: (net) => {
      const { teach } = net.hosts;
      if (teach.lease) teach.typed = { ...teach.lease, gateway: '10.20.12.254' };
      delete teach.lease;
      net.leases = net.leases.filter(({ name }) => name !== teach.name);
    },
    hints: [
      'One PC works and the one beside it doesn’t, on the same switch. Compare the two.',
      'Run ipconfig on both. Three lines should follow the same pattern. Do they?',
      'The gateway on RM12-TEACH is 10.20.12.254, and nothing has that address. Put its settings back to automatic, or type 10.20.12.1.',
    ],
    was: 'Somebody had typed in the PC’s settings by hand, with the wrong gateway: 10.20.12.254 instead of 10.20.12.1. It could reach its neighbours, and had no way out of its own network.',
    trail: [
      'RM12-TEACH could ping RM12-01, so its cable, its switch port and its own address were all right.',
      'Anything further away came back with Destination host unreachable, from the PC’s own address. It couldn’t find the next hop.',
      'ipconfig on the two PCs side by side showed different gateways.',
    ],
    prevent:
      'Leave desk computers on automatic. When one needs a fixed address, reserve it on the DHCP server, so the gateway comes with it.',
  },
  {
    id: 'call-3',
    says: 'Nobody in Room 12 can get to anything. I’m in the staff room and it all works for me. They were adding something to the switch last night, and the PCs stay on.',
    at: 'teach',
    change: (net) => {
      if (net.ports[8]) net.ports[8].trunk = [8];
    },
    hints: [
      'The whole room is out and the staff room isn’t. What does Room 12 share that the staff room doesn’t?',
      'The PCs in Room 12 can reach each other, and not their gateway. Look at what’s between them and rt01.',
      'Port 8 of sw01 is a trunk, the way to rt01 for every VLAN, and it’s only set to carry VLAN 8. Let it carry VLAN 12 too.',
    ],
    was: 'The trunk from the switch to the router, on port 8, had been set to carry VLAN 8 and not VLAN 12. Room 12 was cut off at the switch, while the staff room went out through the same cable.',
    trail: [
      'RM12-TEACH could ping RM12-01, and not 10.20.12.1. So the trouble was between the switch and rt01.',
      'The light on port 8 was on, and LT-DANA used the same cable without trouble. So the cable was fine.',
      'In sw01’s list of ports, the trunk on port 8 carried VLAN 8 only. Its MAC address table had nothing from VLAN 12 on that port either.',
    ],
    prevent:
      'When you add a VLAN to a trunk, check that the ones already there are still on the list. Then test from one room on each.',
  },
  {
    id: 'call-4',
    says: 'First day back after the break, and the teaching PC in Room 12 won’t connect. The student PCs were on before I got here, and they’re fine.',
    at: 'teach',
    change: (net) => {
      const scope = net.scopes.find(({ name }) => name === 'Room 12');
      if (scope) {
        scope.first = '10.20.12.20';
        scope.last = '10.20.12.31';
      }
      delete net.hosts.teach.lease;
      net.leases = [
        ...net.leases.filter(({ name }) => name !== net.hosts.teach.name),
        { ip: '10.20.12.30', name: 'VISITOR-1', mac: '00-00-5E-00-53-71' },
        { ip: '10.20.12.31', name: 'VISITOR-2', mac: '00-00-5E-00-53-72' },
      ];
    },
    hints: [
      'The light is on, so the cable is all right. What address does the PC have, and where did it come from?',
      'An address that starts with 169.254 is one that Windows made up, because nobody gave it one. Who hands them out here?',
      'The DHCP server on dns01 has no addresses left for Room 12. Make the scope’s range longer. Then run ipconfig /renew on the PC.',
    ],
    was: 'The DHCP server had run out of addresses for Room 12. The scope had 12, and all 12 were leased, two of them by visitors’ laptops. The PC got nothing, so Windows gave it one that leads nowhere.',
    trail: [
      'The light was on, and ipconfig showed 169.254.83.107. Windows makes up an address like that when nobody answers.',
      'RM12-01 is in the same VLAN and had a proper address, so the switch wasn’t in the way.',
      'On dns01, the scope for Room 12 had none free, and the list of leases showed who had them.',
    ],
    prevent:
      'Have the DHCP server warn you when a scope is nearly full, and put visitors in a network of their own. Removing a lease frees an address too, but only do that when its computer has really gone, or two can end up with the same one.',
  },
  {
    id: 'call-5',
    says: 'Nothing opens on either PC in Room 12, and the staff room is fine. I did notice that they both have an address and a gateway, and that the gateway answers.',
    at: 'teach',
    change: (net) => {
      const route = net.routers.fw01.routes.find(({ to }) => to === '10.20.12.0');
      if (route) route.to = '10.20.21.0';
    },
    hints: [
      'Find out how far it gets. tracert shows each stop on the way.',
      'Every reply has to find its way back as well. Read the route tables at both ends of the silence, and look for the way to Room 12.',
      'fw01 has a route to 10.20.21.0, a network that doesn’t exist, and none to 10.20.12.0. Add the right one: 10.20.12.0, prefix length 24, next hop 10.20.255.1.',
    ],
    was: 'fw01 had no route back to Room 12. Somebody had typed 10.20.21.0 instead of 10.20.12.0. Traffic from the room arrived, and the replies had nowhere to go.',
    trail: [
      'tracert from RM12-TEACH got an answer from rt01, and then silence.',
      'From rt01 itself, 10.20.4.32 answered. So the way there worked, for anyone fw01 could reply to.',
      'fw01’s route table had 10.20.8.0 for the staff room, and nothing for 10.20.12.0.',
    ],
    prevent:
      'After changing a route, test from every network that uses it. Routers that tell each other their routes, with a protocol such as OSPF, leave less to type.',
  },
  {
    id: 'call-6',
    says: 'The teaching PC in Room 12 was working before they tidied up the wiring. Now it isn’t. The PC beside it is fine, and the light on ours is on.',
    at: 'teach',
    change: (net) => {
      const [one, spare] = [net.ports[3], net.ports[5]];
      if (one && spare) {
        spare.on = true;
        spare.name = 'New';
        one.name = 'Spare';
        one.on = false;
        one.vlan = 1;
      }
      if (net.cables.teach) net.cables.teach.ends[1] = { device: 'sw01', port: '5' };
      delete net.hosts.teach.lease;
    },
    hints: [
      'A light only means that something is at the other end. Which address does the PC have?',
      'It has no proper address and its neighbour does. Follow cable 12-03 to the switch, and compare its port with the neighbour’s.',
      'Cable 12-03 is in port 5, which is in VLAN 1. Put port 5 in VLAN 12. Then run ipconfig /renew on the PC, or take its cable out and put it back.',
    ],
    was: 'The cable had been moved to port 5, which was still in VLAN 1. The light was on, but the PC was on a network by itself, with no router and nobody to hand out an address.',
    trail: [
      'ipconfig showed an address starting with 169.254, so nobody had handed one out. RM12-01 had a proper one.',
      'Cable 12-03 went to port 5 of sw01. The neighbour’s was in port 4.',
      'In the list of ports, port 4 was in VLAN 12 and port 5 in VLAN 1.',
    ],
    prevent:
      'Before you move cables, write down which port each one is in. After, compare the VLANs, and don’t go by the lights.',
  },
  {
    id: 'call-7',
    says: 'Room 12 can’t open the learning site. It spins for ages and gives up. It opens for me in the staff room. There were exams in there last week, if that helps.',
    at: 'teach',
    change: (net) => {
      net.rules.unshift({
        name: 'Exam week',
        from: [room12],
        to: ['10.20.4.32/32'],
        service: 'HTTPS',
        allow: false,
        on: true,
      });
    },
    hints: [
      'Does the server answer Room 12 at all? Try ping, and then the port that a secure site uses.',
      'It answers a ping, and not port 443. Something on the way treats the two differently. What reads ports?',
      'fw01 has a rule called Exam week at the top, which blocks Room 12 from the site. Turn it off.',
    ],
    was: 'A firewall rule from exam week was still on. It blocked Room 12 from the learning site on port 443, and stood above the rule that lets the room in. The first rule that fits decides.',
    trail: [
      'lms01 answered a ping from Room 12, so the way there and back was fine.',
      'Test-NetConnection to port 443 failed. From LT-DANA, it worked.',
      'fw01’s log of blocked traffic named the rule.',
    ],
    prevent:
      'Give a temporary rule an end date, and put taking it out on the same list as putting it in.',
  },
];
