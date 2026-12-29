import type { Term } from '.';

/** The words of the Network screen. */
export const terms: Term[] = [
  {
    name: 'VLAN',
    words: ['VLAN', 'VLANs'],
    means:
      'A way to split one switch into several networks that can’t hear each other, like namespaces on the same machine. Each has a number, and getting from one to another takes a router.',
  },
  {
    name: 'Trunk',
    words: ['trunk', 'Trunk'],
    means:
      'One cable that carries several VLANs at once. What it carries is marked with the VLAN’s number, except for one VLAN that can go unmarked, so the other end can tell them apart.',
  },
  {
    name: 'Subnet mask',
    words: ['subnet mask', 'mask'],
    means:
      'Says how much of an address is the network. With 255.255.255.0, addresses that share the first three numbers are on the same network, and everything else goes through the gateway.',
  },
  {
    name: '169.254 address',
    words: ['169.254'],
    means:
      'An address that Windows makes up for itself when it asked for one and nobody answered. It can’t go through a router, so look for why nobody answered.',
  },
  {
    name: 'Router',
    words: ['router'],
    means:
      'Joins networks, and passes traffic on towards the one it’s meant for. A switch only joins devices within one network.',
  },
  {
    name: 'Route table',
    words: ['route table', 'route tables'],
    means:
      'A list of networks and the next hop towards each, like a routing table in a web framework. The most exact match wins.',
  },
  {
    name: 'ARP',
    words: ['ARP table', 'ARP'],
    means:
      'How a device finds the MAC address behind an IP address on its own network: it asks everyone, and the owner answers. The table is a cache of those answers.',
  },
  {
    name: 'MAC address',
    words: ['MAC address', 'MAC addresses'],
    means:
      'The number built into a network card. It only matters on its own stretch of network, where a switch uses it to pick a port.',
  },
  {
    name: 'Next hop',
    words: ['next hop'],
    means:
      'The router that traffic is handed to next. It has to be on a network that both are connected to.',
  },
  {
    name: 'DHCP server',
    words: ['DHCP server', 'DHCP'],
    means:
      'Hands out addresses to computers as they connect, with the gateway and DNS server to use. Without one, Windows makes up an address that starts with 169.254.',
  },
];
