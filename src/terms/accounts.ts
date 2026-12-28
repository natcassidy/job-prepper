import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Active Directory',
    words: ['Active Directory'],
    means:
      'Where a Windows domain keeps its people, computers and groups. Think of it as the user table that every service in the building shares, with a server of its own in front.',
  },
  {
    name: 'Lockout',
    words: ['lockout', 'lockouts'],
    means:
      'When an account has had too many wrong passwords, the domain refuses it, even with the right one. It’s like a rate limit, except that an administrator may have to lift it.',
  },
  {
    name: 'Open session',
    words: ['open session', 'open sessions'],
    means:
      'Somebody’s sign-in on a computer, with the programs they left running. It goes on until they sign out, even if they lock the screen and walk away.',
  },
  {
    name: 'Credential Manager',
    words: ['Credential Manager'],
    means:
      'Where Windows keeps saved passwords for shared folders and sites. Every person on a computer has a list of their own.',
  },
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
