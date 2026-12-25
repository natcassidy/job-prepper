/** What the app sets out to teach, in the order the Notebook lists it. */
export const skills = [
  'Networks',
  'DNS',
  'VPN',
  'Firewalls',
  'Certificates',
  'Accounts and Active Directory',
  'Windows desktops',
  'Windows servers',
  'Patching',
  'Storage',
  'Backup and recovery',
  'Classroom video',
  'Classroom audio',
] as const;

export type Skill = (typeof skills)[number];

/** Part of the same job, and in no ticket. The Notebook says so. */
export const notCovered = [
  'Disk imaging',
  'Virtual machines',
  'Learning management systems',
  'SQL',
  'Power Apps',
  'Mobile devices',
];
