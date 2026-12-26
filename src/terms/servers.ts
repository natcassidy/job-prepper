import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Service',
    words: ['database service', 'web service', 'VPN service'],
    means:
      'A program that Windows runs in the background, like a daemon. It has a status, which is how it is now, and a start type, which is what happens when the computer starts.',
  },
  {
    name: 'Start type',
    words: ['start type', 'start types', 'StartType'],
    means:
      'What Windows does with a service when the computer starts. Automatic starts it, Manual waits until something asks for it, and Disabled won’t let anything start it.',
  },
  {
    name: 'Listening',
    words: ['listening', 'listens'],
    unless: ' to ',
    means:
      'A program is listening when it has claimed a port and answers what arrives there. If nothing is listening on a port, nothing answers.',
  },
  {
    name: 'SQL Server',
    words: ['SQL Server'],
    means:
      'Microsoft’s database. It runs as a service, called MSSQLSERVER unless someone gave it a name of its own, and normally listens on port 1433.',
  },
];
