import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Cumulative update',
    words: ['cumulative update', 'cumulative updates'],
    means:
      'The month’s fixes for Windows, in one package that has every earlier fix in it too. Like a container image that’s rebuilt each month: you take all of it, or none.',
  },
  {
    name: 'Service account',
    words: ['service account', 'service accounts', 'Service account'],
    means:
      'An account that a program signs in with, not a person. Its password has to match in two places: the domain, and every server that runs the program.',
  },
  {
    name: 'Group Managed Service Account',
    words: ['Group Managed Service Account', 'gMSA'],
    means:
      'A service account whose password the domain changes by itself. Nobody knows it, so nobody has to remember to renew it.',
  },
  {
    name: 'DISM',
    words: ['DISM'],
    means:
      'A tool that comes with Windows, for adding and removing parts of Windows itself. It can list the updates and take one off.',
  },
];
