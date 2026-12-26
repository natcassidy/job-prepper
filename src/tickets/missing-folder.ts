import type { Check, FileSet, RuledOut, Ticket, World } from '../engine/contract';
import { need } from '../engine/need';

/**
 * SPOILERS: this file holds the answers.
 *
 * A search says whether the folder is gone or only somewhere else. Then the question is how old the
 * newest copy is, and what won't be in it.
 */

const FILES = '10.20.4.50';
const NAS = '10.20.6.10';
const DNS = '10.20.0.10';
const LOST = 'D:\\Courses\\First Aid';

const search: Check['action'] = {
  do: 'run',
  on: 'files01',
  command:
    'Get-ChildItem D:\\Courses -Recurse -Directory -Filter "First Aid" | Select-Object FullName',
};

const file = (name: string, changed: string): FileSet => ({ name, gb: 0.002, changed });

/** What's in the folder, with the date each file was last changed. */
const firstAid = (scenarios: string, handout: string): FileSet[] => [
  file('Assessment.xlsx', '2027-06-11T14:02:00'),
  file('Handout.pdf', handout),
  file('Lesson plan.docx', '2027-08-30T09:41:00'),
  file('Scenarios.docx', scenarios),
];

const days = (from: string, back: number) => {
  const day = new Date(Date.parse(`${from}T00:00Z`) - back * 86_400_000);
  return { name: day.toISOString().slice(0, 10), weekend: day.getUTCDay() % 6 === 0 };
};

/** Snapshots at seven and at noon on weekdays, back from one day to another. */
function snapshots(from: string, to: string, now: string): string[] {
  const taken: string[] = [];
  for (let i = 0; days(from, i).name >= to; i++) {
    const { name, weekend } = days(from, i);
    if (!weekend) taken.push(`${name}T12:00`, `${name}T07:00`);
  }
  return taken.filter((at) => at < now);
}

/** Sets the day, the snapshots that are left, and the nights that were backed up. */
function onTheDay(world: World, now: string, oldest: string, lastBackup: string) {
  world.now = now;
  const server = need(world.machines?.files01, 'files01');
  server.snapshots = snapshots(now.slice(0, 10), oldest, now);
  need(world.machines?.nas01, 'nas01').nightly = {
    files01: Array.from({ length: 5 }, (_, i) => `${days(lastBackup, i).name}T01:00`),
  };
  need(server.tasks?.['Nightly backup'], 'Nightly backup').ran = `${lastBackup}T01:00:00`;
  return server;
}

/** The folder goes from its place at one time. */
function gone(world: World, until: string, versions: { files: FileSet[]; since?: string }[]) {
  const server = need(world.machines?.files01, 'files01');
  server.folders = (server.folders ?? []).filter(({ path }) => path !== LOST);
  server.went = versions.map(({ files, since }, i) => ({
    path: LOST,
    files,
    ...(since && { since }),
    until: versions[i + 1]?.since ?? until,
  }));
  return server;
}

function changes(world: World, proves: string, rows: [string, string][]) {
  const list = need(world.documents?.['change list'], 'change list');
  list.rows = rows;
  list.proves = proves;
}

const shareFine: RuledOut = {
  says: 'The shared drive opens, and the other courses are all on it.',
  facts: ['share-opens'],
};
const mayOpen: RuledOut = {
  says: 'Instructors may open and change everything under Courses.',
  facts: ['may-open'],
};
const notMoved: RuledOut = {
  says: 'A search of the whole shared drive doesn’t find it anywhere.',
  facts: ['found-nowhere'],
};

export const ticket: Ticket = {
  id: 'missing-folder',
  number: 10,
  title: 'Our course folder is gone',
  group: 'overnight',
  skills: ['Backup and recovery', 'Storage'],
  caller: { name: 'Priya', role: 'Instructor' },
  again:
    'The First Aid folder isn’t where it should be on the shared drive. Can you find out what happened to it?',
  chainIntro: 'For Priya to have her folder, each of these has to be true',
  places: true,

  steps: [
    {
      id: 'share',
      label: 'The shared drive opens',
      term: 'Shared folder',
      about: 'S: on a staff laptop is really a folder on the file server, D:\\Courses on files01.',
      checks: [
        {
          id: 'open-share',
          label: 'Open the shared drive on Priya’s laptop',
          action: { do: 'look', at: 'caller/shared drive' },
          why: 'It shows what Priya sees. If everything were missing, you’d be looking for a server and not for a folder.',
        },
      ],
    },
    {
      id: 'search',
      label: 'The folder is somewhere on it',
      term: 'Search',
      about: '“It’s gone” often means “it isn’t where I left it”. A search tells the two apart.',
      checks: [
        {
          id: 'search-all',
          label: 'Search the whole shared drive for it',
          action: search,
          hint: 'It isn’t in its usual place. Is it anywhere else?',
          why: 'It takes a minute, and it decides everything after it. If you restore a folder that was only moved, there are two of it.',
        },
        {
          id: 'bin',
          label: 'Look in the Recycle Bin on Priya’s laptop',
          action: { do: 'look', at: 'caller/recycle bin' },
          why: 'It’s the first thing most people try. It has what was deleted from this laptop’s own drive.',
        },
        {
          id: 'change-list',
          label: 'Open the change list',
          action: { do: 'look', at: 'change list' },
          why: 'Somebody may have written down what they did, and when. That gives you a time to compare the copies with.',
        },
      ],
    },
    {
      id: 'place',
      label: 'It’s where it belongs',
      term: 'Path',
      about:
        'People find a folder by where it is. If it slips into another one, it’s as good as gone to them.',
      checks: [
        {
          id: 'open-folder',
          label: 'Have Priya open S:\\First Aid',
          action: { do: 'look', at: 'caller/open folder' },
          why: 'That’s the address everybody uses. It says whether something is there, and not what happened to it.',
        },
      ],
    },
    {
      id: 'copy',
      label: 'There’s a copy to go back to',
      term: 'Snapshots and backup',
      about:
        'A copy is worth what was in it when it was made. How much work you can stand to lose is called the RPO.',
      checks: [
        {
          id: 'snapshots',
          label: 'See which snapshots have the folder',
          action: { do: 'look', at: 'files01/previous versions' },
          why: 'They’re on the server already, so they’re the quickest way back. But there’s only so much room for them, and the oldest go first.',
        },
        {
          id: 'backups',
          label: 'See which backups have the folder',
          action: { do: 'look', at: 'files01/backup history' },
          hint: 'Snapshots aren’t the only copies. How far back do the others go, and how recent are they?',
          why: 'Before you restore anything, know how old the copy is. Whatever was saved after it was made won’t come back.',
        },
      ],
    },
    {
      id: 'open',
      label: 'She’s allowed to open it',
      term: 'Permissions',
      about:
        'A file server can hide folders from people who may not open them, so a missing permission can look like a missing folder.',
      checks: [
        {
          id: 'permissions',
          label: 'See who may use the course folders',
          action: { do: 'look', at: 'files01/folder permissions' },
          why: 'Folders take these on from the one they’re in. So the list for Courses tells you who gets into the ones under it, unless somebody set one apart.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'seen',
      text: 'When did you last see it?',
      why: 'The folder went some time after that. So a copy has to be from about then to be any use.',
    },
    {
      id: 'who',
      text: 'Is it gone for other people too?',
      why: 'If it were only Priya, you’d look at her laptop and at what she’s allowed to open.',
    },
    {
      id: 'changed',
      text: 'Has anyone changed anything in it lately?',
      why: 'That’s what an old copy won’t have. You need to know before you promise anything.',
    },
    {
      id: 'need',
      text: 'When do you need it?',
      why: 'How long someone can manage without a thing is called the RTO. It says whether you have time to look inside a copy first. You nearly always do.',
    },
  ],

  facts: [
    {
      id: 'seen-today',
      note: 'It was there at eight this morning',
      means: 'So it went in the last few hours. A copy from early today would have it.',
    },
    {
      id: 'seen-yesterday',
      note: 'It was there yesterday after lunch',
      means: 'So whatever happened, happened since then.',
    },
    {
      id: 'seen-last-week',
      note: 'Priya last saw it a week ago, on Thursday',
      means: 'It could have been gone for days. The copies you need may be that old.',
    },
    {
      id: 'gone-for-all',
      note: 'Dana can’t find it either',
      means: 'So it isn’t Priya’s laptop or her account. Look at the server.',
    },
    {
      id: 'changed-monday',
      note: 'The last change was yesterday, at ten past three',
      means: 'A copy from after that has everything.',
    },
    {
      id: 'changed-morning',
      note: 'Priya changed the handout yesterday morning',
      means: 'An older copy wouldn’t have that change in it.',
    },
    {
      id: 'changed-thursday',
      note: 'Priya rewrote the scenarios last Thursday, and e-mailed them to Dana',
      means: 'Compare that with the date of any copy you find. And remember the e-mail.',
    },
    {
      id: 'needed',
      note: 'Priya needs it for a class',
      means: 'There’s time to look inside a copy before you put it back. Make sure you use it.',
    },

    {
      id: 'share-opens',
      note: 'The shared drive opens, with the other courses on it',
      means: 'So the file server is up, and Priya’s laptop gets to it. It’s about this one folder.',
      when: [{ topic: 'share.opened', on: 'caller', ok: true }],
      shows: { step: 'share', state: 'working' },
    },
    {
      id: 'found-nowhere',
      note: 'The folder isn’t anywhere on the shared drive',
      means:
        'The search went through every folder. So it was deleted, or moved off the drive. It wasn’t renamed either: Priya’s list has no folder with a new name. What matters now is who has a copy, and how old it is.',
      when: [{ topic: 'folder.searched', on: 'files01', where: 'nowhere' }],
      shows: { step: 'search', state: 'broken' },
    },
    {
      id: 'still-there',
      note: 'The folder is on the shared drive',
      means: 'So there’s nothing to restore. A second copy would only confuse people.',
      highlight: 'First Aid',
      when: [{ topic: 'folder.searched', on: 'files01', where: 'elsewhere', copies: 1 }],
      shows: { step: 'search', state: 'working' },
    },
    {
      id: 'found-elsewhere',
      note: 'It’s inside the Fire Safety folder',
      means:
        'Fire Safety is next to it in the list. It’s easy to drop one folder into another with the mouse and not notice.',
      highlight: 'Fire Safety',
      when: [{ topic: 'folder.searched', on: 'files01', where: 'elsewhere', copies: 1 }],
      shows: { step: 'place', state: 'broken' },
    },
    {
      id: 'found-home',
      note: 'There’s one First Aid folder, where it belongs',
      means:
        'People will find it where they always have, and there’s no second one to confuse them.',
      highlight: 'First Aid',
      when: [{ topic: 'folder.searched', on: 'files01', where: 'home', copies: 1 }],
      shows: { step: 'place', state: 'working' },
    },
    {
      id: 'two-copies',
      note: 'There are two First Aid folders now',
      means: 'People will save in either one, and soon neither of them has everything.',
      highlight: 'First Aid',
      when: [{ topic: 'folder.searched', on: 'files01', copies: 2 }],
    },
    {
      id: 'not-in-bin',
      note: 'It isn’t in Priya’s Recycle Bin',
      means:
        'That says nothing either way. What’s deleted from a network folder doesn’t normally go to anyone’s Recycle Bin.',
      when: [{ topic: 'bin.read', on: 'caller', there: false }],
    },
    {
      id: 'tidied-today',
      note: 'Somebody tidied the shared drive this morning, and removed old folders',
      means: 'That’s a lead. It doesn’t say that First Aid was one of them.',
      highlight: 'last year’s folders removed',
      when: [{ topic: 'document.read', id: 'change list', proves: 'tidied today' }],
    },
    {
      id: 'reorganized',
      note: 'Somebody was rearranging Fire Safety yesterday afternoon',
      means: 'They were working right beside the First Aid folder. That’s a lead, and not proof.',
      highlight: 'Fire Safety',
      when: [{ topic: 'document.read', id: 'change list', proves: 'reorganized' }],
    },
    {
      id: 'backup-paused',
      note: 'The backup of this server was switched off on 27 October',
      means: 'It was for one day, and the list doesn’t say that anyone switched it back on. Check.',
      highlight: 'backup of files01 switched off',
      when: [{ topic: 'document.read', id: 'change list', proves: 'paused' }],
    },
    {
      id: 'not-in-place',
      note: 'There’s nothing at S:\\First Aid',
      means: 'It could have been deleted or moved. From here the two look the same.',
      highlight: 'isn’t there',
      when: [{ topic: 'folder.opened', on: 'caller', ok: false }],
    },
    {
      id: 'opens',
      note: 'Priya can open S:\\First Aid',
      means:
        'It’s where people look for it, and she’s allowed in. Compare the dates with what she remembers changing.',
      highlight: 'Lesson plan.docx',
      when: [{ topic: 'folder.opened', on: 'caller', ok: true }],
      shows: { step: 'place', state: 'working' },
    },
    {
      id: 'snapshot-today',
      note: 'The snapshot from seven this morning has it',
      means: 'It’s a few hours old. Whatever was saved in the folder after seven isn’t in it.',
      highlight: 'Tuesday 14 September, 07:00',
      when: [{ topic: 'snapshots.read', on: 'files01', has: true, at: '2027-09-14T07:00' }],
      shows: { step: 'copy', state: 'working' },
    },
    {
      id: 'snapshot-yesterday',
      note: 'The snapshot from noon yesterday has it in its place, and this morning’s doesn’t',
      means: 'So it left its place between the two. A copy exists, if it turns out you need one.',
      highlight: 'Tuesday 5 October, 12:00',
      when: [{ topic: 'snapshots.read', on: 'files01', has: true, at: '2027-10-05T12:00' }],
      shows: { step: 'copy', state: 'working' },
    },
    {
      id: 'snapshots-none',
      note: 'None of the snapshots has it',
      means:
        'The oldest one left is from Monday, and the folder had gone by then. The ones before it were removed to make room.',
      highlight: 'Monday 1 November, 07:00',
      when: [{ topic: 'snapshots.read', on: 'files01', has: false }],
    },
    {
      id: 'backup-fresh',
      note: 'One of the last nightly backups has it',
      means:
        'There’s a copy on another machine as well, made at one in the morning. Look at which night, if you need it.',
      when: [{ topic: 'backup.listed', on: 'files01', fresh: true }],
      shows: { step: 'copy', state: 'working' },
    },
    {
      id: 'backup-old',
      note: 'The newest backup is nine days old, and has the folder in it',
      means:
        'It’s how the folder was at one in the morning on Wednesday 27 October. Nothing saved after that is in it.',
      highlight: 'Wednesday 27 October, 01:00',
      when: [{ topic: 'backup.listed', on: 'files01', fresh: false }],
      shows: { step: 'copy', state: 'working' },
    },
    {
      id: 'surprised',
      note: 'Priya missed her own last changes when she opened it',
      means:
        'The copy is older than those. She should hear that from you, and not find it out in front of a class.',
      highlight: 'an old Scenarios.docx',
      when: [{ topic: 'folder.opened', on: 'caller', surprised: true }],
    },
    {
      id: 'backup-off',
      note: 'The nightly backup of this server is switched off',
      means:
        'So nobody’s files on it have been backed up since. That needs putting right today, whatever happens with the folder.',
      highlight: 'switched off',
      when: [
        { topic: 'backup.next', on: 'files01', set: false },
        { topic: 'task.read', on: 'files01', task: 'Nightly backup', ready: false },
      ],
    },
    {
      id: 'backup-set',
      note: 'The backup is set to run tonight',
      means: 'Tomorrow there’ll be a new copy of everything on this server.',
      highlight: ['runs next at 1:00 tonight', 'Ready'],
      when: [
        { topic: 'backup.next', on: 'files01', set: true },
        { topic: 'task.read', on: 'files01', task: 'Nightly backup', ready: true },
      ],
    },
    {
      id: 'may-open',
      note: 'Instructors may use everything under Courses',
      means: 'Priya and Dana are instructors, so nothing is being kept from them there.',
      highlight: 'Modify',
      when: [{ topic: 'permission.read', on: 'files01', ok: true }],
      shows: { step: 'open', state: 'working' },
    },
  ],

  decoys: [
    { id: 'hidden', label: 'It’s there, and Priya isn’t allowed to see it' },
    { id: 'share-down', label: 'The shared drive has stopped working' },
  ],

  fixes: [
    {
      id: 'restore-snapshot',
      label: 'Copy it out of the newest snapshot that has it, to a separate folder',
      actions: [{ do: 'set', thing: 'files01/copies', control: 'snapshot', to: 'D:\\Restored' }],
      risk: 'Nothing that anyone has now is touched. Whatever was saved after the snapshot isn’t in it.',
      undo: 'Remove the copy.',
      next: 'put-in',
    },
    {
      id: 'move-back',
      label: 'Move it back to where it belongs',
      actions: [{ do: 'set', thing: 'files01/found', control: 'place', to: 'its own place' }],
      risk: 'Very little, if it’s only in the wrong place: it’s the same folder, with everything that’s been saved in it since. Anyone with a file in it open would have to close it first.',
      undo: 'Move it back to where you found it.',
    },
    {
      id: 'restore-backup',
      label: 'Copy it out of the newest backup that has it, to a separate folder',
      actions: [{ do: 'set', thing: 'files01/copies', control: 'backup', to: 'D:\\Restored' }],
      risk: 'Nothing that anyone has now is touched. Whatever was saved after the backup isn’t in it.',
      undo: 'Remove the copy.',
      next: 'put-in',
    },
    {
      id: 'put-in',
      label: 'Look inside the copy, then copy it to where it belongs',
      actions: [
        {
          do: 'run',
          on: 'files01',
          command: 'robocopy "D:\\Restored\\First Aid" "D:\\Courses\\First Aid" /E',
        },
      ],
      risk: 'Little, as long as the folder isn’t there now: robocopy writes over a file with the same name. Copy it in, don’t move it. A moved folder can keep the permissions of the place it came from.',
      undo: 'Remove it from Courses. The copy in D:\\Restored is still there.',
    },
    {
      id: 'tell',
      label: 'Tell Priya how old the copy is',
      actions: [{ do: 'set', thing: 'caller/told', control: 'copy', to: 'how old it is' }],
      risk: 'None. She can only plan for what she knows.',
      undo: 'There’s nothing to undo.',
    },
    {
      id: 'backup-on',
      label: 'Switch the nightly backup back on',
      actions: [
        {
          do: 'run',
          on: 'files01',
          command: 'Enable-ScheduledTask -TaskName "Nightly backup"',
        },
      ],
      risk: 'Very little. At work, you’d ask whoever switched it off whether they’ve finished.',
      undo: 'Switch it off again with Disable-ScheduledTask.',
    },
    {
      id: 'restore-all',
      label: 'Put the whole shared drive back to the newest snapshot',
      actions: [{ do: 'set', thing: 'files01/copies', control: 'everything', to: 'D:\\Courses' }],
      risk: 'It’s every course, and not only this one.',
      undo: 'You can’t. What people saved since then is gone, unless some other copy has it.',
      forGood: true,
      harm: 'Every file that’s been changed since then goes back to its old version. You’d be fixing one person’s problem with other people’s work.',
    },
  ],

  healthy: {
    now: '2027-09-14T10:25',
    lost: LOST,
    machines: {
      caller: {
        label: 'Priya’s laptop',
        host: 'LT-PRIYA',
        ip: '10.20.8.64',
        dns: [DNS],
        user: 'priya',
        maps: { S: '\\\\files01\\Courses' },
      },
      files01: {
        label: 'File server',
        host: 'FILES01',
        ip: FILES,
        dns: [DNS],
        drives: { D: { size: 931.4, other: 402, tops: ['D:\\Courses'] } },
        shares: { Courses: 'D:\\Courses' },
        folders: [
          ...(
            [
              ['Bookkeeping', 'Ledger exercises.xlsx', '2027-08-24T11:20:00'],
              ['Fire Safety', 'Evacuation plan.docx', '2027-09-09T15:32:00'],
              ['Forklift', 'Checklists.docx', '2027-07-06T10:05:00'],
              ['Welding', 'Week by week.docx', '2027-09-02T08:47:00'],
            ] as const
          ).map(([name, inIt, changed]) => ({
            path: `D:\\Courses\\${name}`,
            files: [file(inIt, changed)],
          })),
          { path: LOST, files: firstAid('2027-08-30T10:15:00', '2027-09-13T15:10:00') },
        ],
        snapshots: ['2027-09-14T07:00'],
        tasks: { 'Nightly backup': { on: true, ran: '2027-09-14T01:00:00', at: '01:00' } },
      },
      nas01: {
        label: 'Backup storage',
        host: 'NAS01',
        ip: NAS,
        dns: [DNS],
        appliance: true,
        drives: { D: { size: 7_400, other: 3_600, tops: [] } },
        shares: { backups: 'D:\\backups' },
        nightly: { files01: ['2027-09-14T01:00'] },
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          'files01.centre.test': { addresses: [FILES], ttl: 3600 },
          'nas01.centre.test': { addresses: [NAS], ttl: 3600 },
        },
      },
    },
    listeners: [
      { ip: FILES, port: 445, label: 'Shared folders' },
      { ip: NAS, port: 445, label: 'Shared folders' },
    ],
    documents: { 'change list': { title: 'Change list', rows: [] } },
  },

  lab: {
    title: 'Get a folder back, and see what’s missing',
    about:
      'You delete a folder and bring it back from a snapshot. The part to notice is the change that doesn’t come back with it.',
    minutes: 20,
    tried: false,
    needs: [
      'A Windows Server virtual machine with Desktop Experience, which has the usual windows. Nothing else should depend on it',
      'Its built-in Administrator account, signed in',
    ],
    setUp: [
      {
        do: 'Open Windows PowerShell as administrator. Make a folder with one file in it.',
        type: [
          'New-Item "C:\\Lab\\First Aid" -ItemType Directory',
          'Set-Content "C:\\Lab\\First Aid\\Notes.txt" "Monday"',
        ],
      },
      {
        do: 'Take a snapshot. In File Explorer, right-click Local Disk (C:) and choose Properties, then the Shadow Copies tab. Choose C:\\ and press Create Now. If that’s grey, press Enable first: it takes one as well.',
        expect: 'Today’s date and the time, in the list at the bottom.',
      },
      {
        do: 'Work on. This change comes after the snapshot.',
        type: ['Set-Content "C:\\Lab\\First Aid\\Notes.txt" "Tuesday"'],
      },
    ],
    breakIt: [
      {
        do: 'Open the folder the way other people do, over the network, even though it’s the same computer. In File Explorer’s address bar, type this. Then delete the First Aid folder there.',
        type: ['\\\\localhost\\C$\\Lab'],
        expect:
          'Windows asks whether you’re sure that you want to delete it permanently. Look in the Recycle Bin afterwards: it isn’t there.',
      },
    ],
    findIt: [
      {
        do: 'First make sure that it’s gone, and not only moved.',
        type: ['Get-ChildItem C:\\Lab -Recurse -Directory -Filter "First Aid"'],
        expect: 'Nothing, so it’s gone.',
      },
      {
        do: 'See which snapshots there are.',
        type: ['vssadmin list shadows /for=C:'],
        expect: 'One, with the time it was made.',
      },
      {
        do: 'In the window with \\\\localhost\\C$, go up one level. Right-click Lab and choose Properties, then Previous Versions. Pick the snapshot and press Open, not Restore.',
        expect:
          'The folder as it was. Restore would put back everything in Lab, not just this one.',
      },
    ],
    putItBack: [
      {
        do: 'Make a folder to restore to. Then copy First Aid from the window with the snapshot into it, and read the file.',
        type: [
          'New-Item C:\\Restored -ItemType Directory',
          'Get-Content "C:\\Restored\\First Aid\\Notes.txt"',
        ],
        expect: 'Monday. Tuesday’s change isn’t in it. That’s the sentence you’d owe the caller.',
      },
      {
        do: 'Now that you know what you have, copy it to its place. A folder that’s moved can keep the permissions of the place it came from.',
        type: ['Copy-Item "C:\\Restored\\First Aid" C:\\Lab -Recurse'],
      },
      {
        do: 'Clean up. If you pressed Enable earlier, press Disable in the same window. The first command deletes the oldest snapshot of C:, which is yours if there was only one.',
        type: [
          'vssadmin delete shadows /for=C: /oldest',
          'Remove-Item C:\\Lab, C:\\Restored -Recurse',
        ],
      },
    ],
  },

  shift: {
    place: 'files',
    asks: 'need',
    chases:
      'It’s Priya, about First Aid. I don’t need it this minute, but I’d like to know that somebody’s looking.',
  },

  goal: [
    {
      label: 'Have Priya open the folder',
      why: 'That’s what failed. She’s also the one who can tell whether it has what she needs in it.',
      action: { do: 'look', at: 'caller/open folder' },
      expect: { topic: 'folder.opened', on: 'caller', ok: true, surprised: false },
    },
    {
      label: 'Search the shared drive for it again',
      why: 'There should be one of it, in its own place. A second copy is a new problem, because people will save in both.',
      action: search,
      expect: { topic: 'folder.searched', on: 'files01', copies: 1, where: 'home' },
    },
    {
      label: 'See that there’s a backup tonight',
      why: 'Next time, a copy may be all there is. See that tonight’s is on its way.',
      action: { do: 'look', at: 'files01/backup history' },
      expect: { topic: 'backup.next', on: 'files01', set: true },
    },
  ],

  causes: [
    {
      id: 'deleted-today',
      round: 'guided',
      label: 'It was deleted, and a snapshot from before that still has it',
      breaks: 'search',
      says: 'The First Aid folder has disappeared from the shared drive. The whole folder. I teach from it tomorrow.',
      thanks: 'All four files are there, and so is yesterday’s handout. Thank you.',
      stuck: {
        many: 'some',
        by: 1355,
        says: 'Two instructors were missing a folder that Priya needed the next morning.',
      },
      answers: {
        seen: {
          says: 'This morning at eight. I printed the lesson plan from it.',
          facts: ['seen-today'],
        },
        who: {
          says: 'Dana looked as well. It isn’t there on hers.',
          facts: ['gone-for-all'],
        },
        changed: {
          says: 'I replaced the handout yesterday, at ten past three. Nothing today.',
          facts: ['changed-monday'],
        },
        need: { says: 'Tomorrow, nine o’clock.', facts: ['needed'] },
      },
      change: (world) => {
        onTheDay(world, '2027-09-14T10:25', '2027-09-09', '2027-09-14');
        gone(world, '2027-09-14T09:40', [
          { files: firstAid('2027-08-30T10:15:00', '2027-09-13T15:10:00') },
        ]);
        changes(world, 'tidied today', [
          ['Tuesday 14 September, 09:40', 'Shared drive tidied: last year’s folders removed'],
          ['Friday 10 September, 12:15', 'Room 9: spare HDMI cable put in the drawer'],
        ]);
      },
      path: [
        { ask: 'seen' },
        { ask: 'changed' },
        { check: 'open-share' },
        { mark: 'share', as: 'working' },
        { check: 'search-all' },
        { mark: 'search', as: 'broken' },
        { check: 'snapshots' },
        { mark: 'copy', as: 'working' },
      ],
      provenBy: [['found-nowhere', 'snapshot-today']],
      doubts: {
        'found-nowhere': 'Has it been deleted, or is it somewhere else on the drive?',
        'snapshot-today': 'Is there a copy from before it went, and how old is it?',
      },
      notThese: {
        moved: notMoved,
        'deleted-earlier': {
          says: 'This morning’s snapshot has it, so it went after seven today.',
          facts: ['snapshot-today'],
        },
        hidden: mayOpen,
        'share-down': shareFine,
      },
      solvedBy: [
        ['restore-snapshot', 'put-in'],
        ['restore-backup', 'put-in'],
      ],
      writeUp: {
        cause:
          'The First Aid folder was deleted from the shared drive this morning, most likely when old folders were being cleared out. What’s deleted from a network folder doesn’t normally go to a Recycle Bin, so it was simply gone.',
        fix: 'Copied it from the seven o’clock snapshot into a separate folder, looked inside, and copied it to its place. Nothing had been saved in it since seven, so nothing is missing.',
        prevent:
          'When you clear out a shared drive, move the old folders to one called “To delete”, and empty that a month later.',
        mention: [
          'It was a search, not a guess, that showed it was gone',
          'How old the copy was, and that nothing had changed since',
          'It went into a separate folder first',
        ],
      },
    },
    {
      id: 'moved',
      round: 'hints',
      label: 'Nobody deleted it. It’s been moved into another folder',
      breaks: 'place',
      says: 'The First Aid folder isn’t on the shared drive. All of it has gone, and I have a class at one.',
      thanks: 'There it is, with everything in it. I’ll look next door first another time.',
      stuck: {
        many: 'some',
        by: 265,
        says: 'Two instructors were missing a folder that Priya needed that afternoon.',
      },
      answers: {
        seen: { says: 'Yesterday, just after lunch.', facts: ['seen-yesterday'] },
        who: { says: 'Dana can’t see it either. I asked.', facts: ['gone-for-all'] },
        changed: {
          says: 'I corrected the handout yesterday morning. There were two spelling mistakes in it.',
          facts: ['changed-morning'],
        },
        need: { says: 'At one o’clock today.', facts: ['needed'] },
      },
      change: (world) => {
        onTheDay(world, '2027-10-06T08:35', '2027-10-01', '2027-10-06');
        const files = firstAid('2027-08-30T10:15:00', '2027-10-05T08:50:00');
        gone(world, '2027-10-05T16:20', [{ files }]).folders?.push({
          path: 'D:\\Courses\\Fire Safety\\First Aid',
          files,
          since: '2027-10-05T16:20',
        });
        changes(world, 'reorganized', [
          ['Tuesday 5 October, 16:20', 'Shared drive: Fire Safety sorted into one folder per week'],
          ['Monday 4 October, 11:00', 'Front desk printer: new toner'],
        ]);
      },
      path: [
        { ask: 'seen' },
        { ask: 'who' },
        { check: 'open-share' },
        { mark: 'share', as: 'working' },
        { check: 'search-all' },
        { mark: 'search', as: 'working' },
        { mark: 'place', as: 'broken' },
      ],
      provenBy: [['found-elsewhere']],
      doubts: {
        'found-elsewhere': 'It isn’t in its place. Have you looked everywhere else on the drive?',
      },
      notThese: {
        'deleted-today': {
          says: 'It’s still on the shared drive, so nobody deleted it.',
          facts: ['still-there'],
        },
        'deleted-earlier': {
          says: 'It’s still on the shared drive, so nobody deleted it.',
          facts: ['still-there'],
        },
        hidden: mayOpen,
        'share-down': shareFine,
      },
      solvedBy: [['move-back']],
      notYet: [
        {
          after: 'restore-snapshot',
          says: 'That’s a second copy. The folder itself is still on the shared drive.',
        },
        {
          after: 'restore-backup',
          says: 'That’s a second copy. The folder itself is still on the shared drive.',
        },
        {
          after: 'put-in',
          says: 'There are two of it on the shared drive now, and people will save in both. Take the copy out again, and look at where the first one went.',
          undo: true,
        },
      ],
      writeUp: {
        cause:
          'The First Aid folder had been dropped into Fire Safety, the folder next to it, while that one was being sorted yesterday afternoon. Nothing was deleted.',
        fix: 'Moved it back to its place. Priya opened it, and a search finds only the one.',
        prevent:
          'Let instructors change what’s inside a course folder, but not move or delete the folder itself. On each one, allow Delete for the files and folders inside it, and not for the folder itself.',
        mention: [
          'A search came before any restore',
          'Restoring it would have left two copies',
          'A change that makes this harder to do by accident',
        ],
      },
    },
    {
      id: 'deleted-earlier',
      round: 'solo',
      label: 'It was deleted before the oldest snapshot, so only a backup has it',
      breaks: 'search',
      says: 'Good morning. I can’t find the First Aid folder on the shared drive. I teach from it on Monday.',
      thanks:
        'Thank you for telling me what isn’t in it. I’ll get Thursday’s scenarios back from Dana’s e-mail.',
      stuck: {
        many: 'some',
        by: 4345,
        says: 'Two instructors were missing a folder that Priya needed on Monday.',
      },
      answers: {
        seen: {
          says: 'Thursday last week. I’ve been teaching off site since.',
          facts: ['seen-last-week'],
        },
        who: {
          says: 'Yes. Dana noticed on Tuesday, and thought I’d moved it.',
          facts: ['gone-for-all'],
        },
        changed: {
          says: 'I rewrote the scenarios that Thursday, from two until about three. I e-mailed them to Dana as well.',
          facts: ['changed-thursday'],
        },
        need: { says: 'Monday morning.', facts: ['needed'] },
      },
      change: (world) => {
        const server = onTheDay(world, '2027-11-05T08:40', '2027-11-01', '2027-10-27');
        const handout = '2027-10-05T08:50:00';
        gone(world, '2027-10-29T15:30', [
          { files: firstAid('2027-08-30T10:15:00', handout) },
          { files: firstAid('2027-10-28T14:55:00', handout), since: '2027-10-28T14:55' },
        ]);
        need(server.tasks?.['Nightly backup'], 'Nightly backup').on = false;
        changes(world, 'paused', [
          ['Friday 29 October, 15:30', 'Shared drive tidied: last year’s folders removed'],
          [
            'Wednesday 27 October, 09:00',
            'nas01: bigger drives going in, so backup of files01 switched off for the day',
          ],
        ]);
      },
      path: [
        { ask: 'seen' },
        { ask: 'changed' },
        { check: 'search-all' },
        { mark: 'search', as: 'broken' },
        { check: 'snapshots' },
        { check: 'backups' },
        { mark: 'copy', as: 'working' },
      ],
      provenBy: [['found-nowhere', 'snapshots-none', 'backup-old']],
      doubts: {
        'found-nowhere': 'Has it been deleted, or is it somewhere else on the drive?',
        'snapshots-none': 'Do any of the quick copies still have it?',
        'backup-old': 'What’s the newest copy that has it, anywhere?',
      },
      notThese: {
        'deleted-today': {
          says: 'None of the snapshots that are left has it.',
          facts: ['snapshots-none'],
        },
        moved: notMoved,
        hidden: mayOpen,
        'share-down': shareFine,
      },
      solvedBy: [['restore-backup', 'put-in', 'tell', 'backup-on']],
      notYet: [
        {
          after: 'restore-snapshot',
          says: 'None of the snapshots has the folder, so there was nothing to copy.',
        },
        {
          after: 'put-in',
          says: 'The folder is there again, as it was nine days ago. Does Priya know that? And look at when the next backup is.',
        },
        {
          after: 'tell',
          says: 'She knows how old the copy is. What’s left is for the next time: look at when the next backup is.',
        },
        {
          after: 'backup-on',
          says: 'There’ll be a backup tonight. That doesn’t help Priya with this folder yet.',
        },
      ],
      writeUp: {
        cause:
          'The First Aid folder was deleted some time after Priya used it on Thursday 28 October, most likely in Friday’s tidy-up. The snapshots only go back to Monday, and the nightly backup had been off since the 27th: it was switched off for a day’s work and never switched back on.',
        fix: 'Restored the folder from the backup of 27 October, by way of a separate folder. Told Priya that the scenarios rewritten on the 28th aren’t in it, and that Dana has them in an e-mail. Switched the backup on again.',
        prevent:
          'An alert when a night goes by without a backup. And a practice restore every term, because a backup that nobody has restored isn’t proven.',
        mention: [
          'The date of the copy, and what isn’t in it',
          'Priya was told before she found out',
          'The backup is on again, and what would catch it next time',
        ],
      },
    },
  ],

  sources: [
    {
      title: 'Volume Shadow Copy Service',
      url: 'https://learn.microsoft.com/en-us/windows-server/storage/file-server/volume-shadow-copy-service',
      checks:
        'Snapshots of shared folders are kept on the server, and the oldest are deleted to make room',
    },
    {
      title: 'Get-ChildItem',
      url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/get-childitem',
      checks: 'Searching with -Recurse, -Directory and -Filter, and how the list is laid out',
    },
    {
      title: 'Move-Item',
      url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/move-item',
      checks: 'Moving a folder within a drive',
    },
    {
      title: 'Access-based enumeration',
      url: 'https://learn.microsoft.com/en-us/windows-server/storage/dfs-namespaces/enable-access-based-enumeration-on-a-namespace',
      checks: 'A file server can hide folders from people who may not open them',
    },
  ],
};
