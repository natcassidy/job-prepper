import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Domain controller',
    words: ['domain controller', 'domain controllers'],
    means:
      'The server that holds a domain’s accounts and checks everyone’s password. Computers in the domain ask it before they let someone in.',
  },
  {
    name: 'Computer account',
    words: ['computer account', 'Computer account'],
    means:
      'A computer in a domain has an account there too, with a password that it changes by itself. If the two sides stop agreeing on that password, the domain won’t vouch for anyone on that computer.',
  },
  {
    name: 'Policy',
    words: ['policy', 'policies', 'Group Policy'],
    means:
      'Settings that a domain gives to its computers, depending on where each one is filed. A computer picks up new ones as it starts, and every so often after that.',
  },
  {
    name: 'Local administrator',
    words: ['own administrator account'],
    means:
      'An account kept on one computer, that can change anything on it. It works even when the domain can’t be reached, because the domain has no part in it.',
  },
];
