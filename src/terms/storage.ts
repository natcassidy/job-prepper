import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Folder limit (quota)',
    words: ['quota', 'folder limit', 'folder limits', 'Quotas'],
    means:
      'The most that one folder may hold, set by whoever runs the server. Once it’s reached, Windows refuses new files there, however much room the drive has.',
  },
  {
    name: 'IIS',
    words: ['IIS'],
    means:
      'Internet Information Services, the web server that comes with Windows. It writes down every request in a log file.',
  },
  {
    name: 'nas01',
    words: ['nas01'],
    means:
      'The centre’s backup storage: a box of drives on the network, with shared folders on it. Backups go there so that they aren’t on the server they’re a copy of.',
  },
  {
    name: 'robocopy',
    words: ['robocopy'],
    means:
      'A copying program that comes with Windows. It can pick files by age, try again when the network drops, and remove each one after it’s copied.',
  },
  {
    name: 'Snapshot',
    words: ['snapshot', 'snapshots', 'Previous Versions'],
    means:
      'A copy of a drive as it was at one moment, kept on the same drive. It’s quick to go back to, but it goes when the drive does, and the oldest are removed to make room.',
  },
  {
    name: 'RPO',
    words: ['RPO'],
    means:
      'Recovery point objective: the most work you’re prepared to lose. If it’s a day, there has to be a good copy every day.',
  },
  {
    name: 'RTO',
    words: ['RTO'],
    means:
      'Recovery time objective: how long people can manage without something. It decides how quickly you have to be able to put it back.',
  },
];
