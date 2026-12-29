import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'VPN',
    words: ['VPN'],
    means:
      'A private, encrypted connection to a workplace over the ordinary internet. Once it’s up, the laptop can reach things as if it were in the building.',
  },
  {
    name: 'Gateway',
    words: ['gateway'],
    means:
      'A machine that stands between two networks and passes traffic from one to the other. A PC’s default gateway is its router, and a VPN gateway is what people outside connect to.',
  },
  {
    name: 'SSTP',
    words: ['SSTP'],
    means:
      'Microsoft’s kind of VPN that runs inside HTTPS. It looks like a visit to a secure website, so most networks let it out.',
  },
  {
    name: 'Domain',
    words: ['domain'],
    means:
      'A group of Windows computers and accounts managed from one place. A computer that joins gets the workplace’s settings, and lets its people sign in.',
  },
  {
    name: 'Event log',
    words: ['event log'],
    means:
      'Where Windows and its services write down what happened, with a time and a number for each kind of event. It’s like a service’s log file, but one for the whole computer.',
  },
];
