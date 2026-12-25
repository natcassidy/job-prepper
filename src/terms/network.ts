import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'DNS',
    words: ['DNS'],
    means:
      'Turns a name into an address, like service discovery with a cache. Every PC asks a DNS server before it can connect to a name.',
  },
  {
    name: 'DNS server',
    words: ['DNS server', 'DNS servers'],
    means:
      'The computer that answers name lookups. An office usually runs its own, because names that exist only inside aren’t known on the internet.',
  },
  {
    name: 'DNS record',
    words: ['DNS record', 'shared record'],
    means:
      'One line on a DNS server that says which address a name points to. Change it and everyone who asks gets the new answer.',
  },
  {
    name: 'Saved answer',
    words: ['saved answer', 'saved answers'],
    means:
      'Windows keeps the answer to a lookup so it doesn’t have to ask again. It’s a cache with an expiry time, so it can be out of date until then.',
  },
  {
    name: 'Firewall',
    words: ['firewall'],
    means:
      'A filter between networks that lets some traffic through and drops the rest. Rules usually name an address and a port, so one service can be blocked while others work.',
  },
  {
    name: 'Port',
    words: ['port', 'port 443'],
    means:
      'A number that says which service on a computer you want, as when you run something on localhost:3000. Secure websites use 443.',
  },
  {
    name: 'Certificate',
    words: ['certificate'],
    means:
      'A signed file that proves a server is who it says it is. The browser checks it before sending anything.',
  },
];
