import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Domain controller',
    words: ['domain controller', 'domain controllers'],
    means:
      'A server that keeps a domain’s accounts and says whether a sign-in is allowed. It’s like an identity service that every PC in the building asks.',
  },
  {
    name: 'Computer account',
    words: ['computer account'],
    means:
      'A computer’s own account in the domain, with a password that it chooses and changes by itself. It has to sign in with that before the domain will answer it about anybody.',
  },
  {
    name: 'Saved sign-in',
    words: ['saved sign-in', 'saved sign-ins'],
    means:
      'What Windows keeps about the last ten people who signed in on a PC, so it can let them in when it can’t reach the domain. It doesn’t help anyone who’s new to that PC.',
  },
  {
    name: 'Administrator',
    words: ['administrator'],
    means:
      'An account that can change anything on a computer. Each PC has one of its own, which works without the domain, so its password is kept by support.',
  },
  {
    name: 'Image',
    words: ['image from June'],
    means:
      'A copy of a whole disk, with Windows and the programs on it. Putting one back is quicker than setting up a PC again, but everything on it is as old as the copy.',
  },
];
