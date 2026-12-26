import type { Cause, RuledOut, Ticket, World } from '../engine/contract';
import { need } from '../engine/need';

/**
 * SPOILERS: this file holds the answers.
 *
 * Windows uses the same words for a full drive and for a folder that has reached its limit. Who's
 * affected separates those two. What is filling the drive, and since when, does the rest.
 */

const SITE = 'lms.centre.test';
const LMS = '10.20.4.32';
const NAS = '10.20.6.10';
const DNS = '10.20.0.10';
const UPLOADS = 'C:\\inetpub\\learning\\uploads';
const LOGS = 'C:\\inetpub\\logs\\LogFiles\\W3SVC1';

/** Puts the web server's logs there: one file a day, about 0.13 GB each. The rest was used lately. */
function logs(world: World, oldest: string, count: number, gb: number) {
  const server = need(world.machines?.lms01, 'lms01');
  for (const { path, files } of server.folders ?? []) {
    const [set] = files;
    if (set && path !== 'C:\\Program Files') set.changed = `${world.now}:00`;
  }
  const changed = `${world.now.slice(0, 10)}T08:00:00`;
  const folder = { path: LOGS, files: [{ name: 'u_ex{date}.log', gb, changed, oldest, count }] };
  server.folders = [...(server.folders ?? []).filter(({ path }) => path !== LOGS), folder];
  return server;
}

function changes(world: World, proves: string, rows: [string, string][]) {
  const list = need(world.documents?.['change list'], 'change list');
  list.rows = rows;
  list.proves = proves;
}

/** Backups that finished on nas01, on the seven nights up to this one. */
function backedUp(world: World, last: string) {
  const day = Date.parse(`${last}T00:00Z`);
  need(world.machines?.nas01, 'nas01').nightly = {
    lms01: Array.from(
      { length: 7 },
      (_, i) => `${new Date(day - i * 86_400_000).toISOString().slice(0, 10)}T01:00:00`,
    ),
  };
}

const allowed: RuledOut = {
  says: 'Windows would have said “Access to the path is denied”. It said there’s no space, so the site had already been let in.',
  facts: ['no-space-logged', 'may-write'],
};
const small: RuledOut = {
  says: 'The files are 5 MB at most, and the site accepts 200.',
  facts: ['under-limit'],
};
const backupsAway: RuledOut = {
  says: 'Last night’s backup went to nas01, where it belongs.',
  facts: ['backup-away'],
};
const noLimit: RuledOut = {
  says: 'Every course is refused, and none of their folders has reached its limit.',
  facts: ['limits-fine'],
};

const message: Cause['answers'][string] = {
  says: '“Sorry, your file couldn’t be saved. There isn’t enough space.”',
  facts: ['says-no-space'],
};

export const ticket: Ticket = {
  id: 'uploads-fail',
  number: 9,
  title: 'My students can’t hand in their work',
  group: 'overnight',
  skills: ['Storage', 'Windows servers', 'Backup and recovery'],
  caller: { name: 'Dana', role: 'Instructor' },
  again: 'Students can’t hand in their work. It says there isn’t enough space again.',
  chainIntro: 'For a student to hand something in, each of these has to be true',

  steps: [
    {
      id: 'upload',
      label: 'The file reaches the server',
      term: 'Upload',
      about:
        'The student’s browser sends the file to the site. The site has to have all of it before it can save anything.',
      checks: [
        {
          id: 'site-log',
          label: 'Read the site’s own log',
          action: { do: 'look', at: 'lms01/site log' },
          why: 'The student sees a polite message. The log says how far the file got, and what Windows told the site.',
        },
        {
          id: 'try-other',
          label: 'Have Dana hand in a test file for First Aid',
          action: { do: 'look', at: 'caller/hand in/first-aid' },
          hint: 'Dana teaches Welding. What happens in a course that isn’t hers?',
          why: 'Each course has a folder of its own, and they’re all on one drive. If one course works and another doesn’t, the trouble is in what they don’t share.',
        },
      ],
    },
    {
      id: 'size',
      label: 'It isn’t too big for the site',
      term: 'Upload limit',
      about: 'A web site turns away files above a certain size, so that nobody can send it a film.',
      checks: [
        {
          id: 'site-limit',
          label: 'See the largest file the site accepts',
          action: { do: 'look', at: 'lms01/upload settings' },
          why: 'Compare it with the files that people are sending. It’s about one file at a time, not about how much there is already.',
        },
      ],
    },
    {
      id: 'quota',
      label: 'The course’s folder has room',
      term: 'Quota',
      about:
        'Whoever runs a server can set the most that a folder may hold, so that one course can’t fill the drive for everybody.',
      checks: [
        {
          id: 'limits',
          label: 'See the limits on the course folders',
          action: { do: 'look', at: 'lms01/folder limits' },
          hint: 'Somebody can set a limit on one folder. Has one been reached?',
          why: 'When a folder reaches its limit, programs get the same error as for a full drive. So “not enough space” doesn’t say which of the two it is.',
        },
      ],
    },
    {
      id: 'drive',
      label: 'The drive has room',
      term: 'Storage',
      about:
        'Everything on this server is on one drive: Windows, the site, what students hand in, and the logs.',
      checks: [
        {
          id: 'free',
          label: 'See how much room is left on the drive',
          action: { do: 'run', on: 'lms01', command: 'Get-PSDrive C' },
          why: 'Two numbers, used and free. It’s the quickest way to know whether to look for what’s filling the drive, or for something else.',
        },
        {
          id: 'sizes',
          label: 'See what’s using the drive',
          action: { do: 'look', at: 'lms01/folder sizes' },
          why: 'A full drive isn’t a cause yet. What’s taking the space, and whether it belongs there, is.',
        },
        {
          id: 'backup-log',
          label: 'Read the nightly backup’s log',
          action: { do: 'look', at: 'lms01/backup log' },
          why: 'It’s the biggest thing that happens on this server at night. The log says how much it copied, and where to.',
        },
        {
          id: 'storage',
          label: 'See if the backup storage answers',
          action: { do: 'run', on: 'lms01', command: 'Test-Path \\\\nas01\\backups' },
          why: 'True means that the server can open the shared folder right now. That’s what the backup needs tonight.',
        },
        {
          id: 'change-list',
          label: 'Open the change list',
          action: { do: 'look', at: 'change list' },
          why: 'If it worked before, something may have changed. Or something has been growing, and the list has nothing.',
        },
      ],
    },
    {
      id: 'write',
      label: 'The site may write there',
      term: 'Permissions',
      about:
        'The site runs as an account of its own. That account needs permission to put files in the uploads folder.',
      checks: [
        {
          id: 'permissions',
          label: 'See who may write in the uploads folder',
          action: { do: 'look', at: 'lms01/folder permissions' },
          why: 'Modify includes writing. If the site’s account weren’t on the list, it would be refused however much room there is.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'who',
      text: 'Is it every course, or only yours?',
      why: 'The courses share a drive, and each has its own folder. So this one answer cuts the list in half.',
    },
    {
      id: 'message',
      text: 'What does the screen say, word for word?',
      why: '“Not enough space”, “too big” and “not allowed” are three different faults, and people call all of them “it won’t upload”.',
    },
    {
      id: 'size',
      text: 'How big are the files?',
      why: 'One enormous file is refused for its own size. A small one isn’t.',
    },
    {
      id: 'when',
      text: 'When did it last work?',
      why: 'It gives you a time to compare with the change list, and with whatever has been growing.',
    },
  ],

  facts: [
    {
      id: 'every-course',
      note: 'Every course is refused',
      means: 'So look at what the courses share: one site, on one server, with one drive.',
    },
    {
      id: 'one-course',
      note: 'Only Welding is refused',
      means:
        'So look at what Welding has to itself. The other courses use the same site and the same drive.',
    },
    {
      id: 'says-no-space',
      note: 'The site says there isn’t enough space',
      means:
        'Enough space where? A drive can be full, and so can a folder with a limit on it. Windows has the same words for both.',
    },
    {
      id: 'small-files',
      note: 'The files are 5 MB at most',
      means: 'Those are small. Compare that with what the site accepts.',
    },
    {
      id: 'worked-friday',
      note: 'It worked on Friday',
      means: 'Nobody tried over the weekend, so it stopped some time since then.',
    },
    {
      id: 'worked-today',
      note: 'It worked this morning',
      means: 'The first few got theirs in, and then it stopped. Something ran out during the day.',
    },
    {
      id: 'worked-yesterday',
      note: 'It worked yesterday',
      means: 'So something happened overnight. What runs on this server at night?',
    },

    {
      id: 'arrived',
      note: 'The whole file reaches the server',
      means: 'So the network and the site have done their part. Saving it is what comes next.',
      highlight: 'All 3 MB',
      when: [{ topic: 'upload.received', on: 'lms01' }],
      shows: { step: 'upload', state: 'working' },
    },
    {
      id: 'no-space-logged',
      note: 'Windows told the site there isn’t enough space',
      means:
        'The site had got as far as saving. If it weren’t allowed to write there, Windows would have said “Access to the path is denied” before that.',
      highlight: 'There is not enough space on the disk.',
      when: [{ topic: 'upload.logged', on: 'lms01', ok: false }],
      shows: { step: 'write', state: 'working' },
    },
    {
      id: 'saved',
      note: 'The site saved the last file',
      means: 'It arrived, there was room for it, and the site was allowed to write it.',
      highlight: 'Saved.',
      when: [{ topic: 'upload.logged', on: 'lms01', ok: true }],
      shows: { step: 'write', state: 'working' },
    },
    {
      id: 'other-takes',
      note: 'First Aid takes a file',
      means: 'Its folder is on the same drive as Welding’s. So the drive has room.',
      highlight: 'has been handed in',
      when: [{ topic: 'upload.tried', course: 'first-aid', ok: true }],
      shows: { step: 'drive', state: 'working' },
    },
    {
      id: 'other-refuses',
      note: 'First Aid refuses a file too',
      means: 'So it isn’t one course’s folder. Look at what the courses share.',
      highlight: 'There isn’t enough space',
      when: [{ topic: 'upload.tried', course: 'first-aid', ok: false }],
    },
    {
      id: 'accepts',
      note: 'The site accepts files up to 200 MB',
      means: 'That’s for one file at a time. Compare it with what people are sending.',
      highlight: '200 MB',
      when: [{ topic: 'upload.limit', on: 'lms01', mb: 200 }],
    },
    {
      id: 'under-limit',
      note: 'The files are far smaller than the site’s limit',
      means: '5 MB against 200. Their size isn’t what’s stopping them.',
      from: ['small-files', 'accepts'],
      shows: { step: 'size', state: 'working' },
    },
    {
      id: 'limit-reached',
      note: 'Welding’s folder has reached its limit: 20 GB of 20',
      means:
        'Windows refuses anything more in that folder, however much room the drive has. The other folders have limits of their own.',
      highlight: ['20 GB of 20 GB', '21474836480'],
      when: [{ topic: 'limit.read', on: 'lms01', path: `${UPLOADS}\\welding`, full: true }],
      shows: { step: 'quota', state: 'broken' },
    },
    {
      id: 'limits-fine',
      note: 'No course has reached its folder’s limit',
      means: 'So no folder limit is in the way.',
      when: [{ topic: 'limits.read', on: 'lms01', reached: false }],
      shows: { step: 'quota', state: 'working' },
    },
    {
      id: 'drive-full',
      note: 'The drive has no room left',
      means:
        'Nothing on this server can save a file, whichever course it’s for. Next: what’s using all that space?',
      highlight: ['0.00', '0 B', '0 GB'],
      when: [{ topic: 'drive.read', on: 'lms01', letter: 'C', room: 'none' }],
      shows: { step: 'drive', state: 'broken' },
    },
    {
      id: 'drive-roomy',
      note: 'The drive has plenty of room',
      means: 'More than half of it is free. The drive isn’t what’s stopping anyone.',
      highlight: ['142.4', '142 GB', '152.8', '153 GB'],
      when: [{ topic: 'drive.read', on: 'lms01', letter: 'C', room: 'plenty' }],
      shows: { step: 'drive', state: 'working' },
    },
    {
      id: 'logs-most',
      note: 'The web server’s old logs take up 165 GB, two thirds of the drive',
      means:
        'IIS starts a new log file every day, and doesn’t delete the old ones. These go back to August 2023.',
      highlight: '165 GB',
      when: [{ topic: 'space.read', on: 'lms01', most: 'C:\\inetpub\\logs' }],
    },
    {
      id: 'courses-most',
      note: 'The courses are the biggest thing on the drive',
      means: 'That’s what this server is for. Nothing else on it has grown out of proportion.',
      when: [{ topic: 'space.read', on: 'lms01', most: 'C:\\inetpub\\learning' }],
    },
    {
      id: 'backup-most',
      note: 'Backups take up 153 GB of the web server’s own drive',
      means:
        'A backup is meant to be somewhere else, in case this server is lost. These have arrived one a night since Monday.',
      highlight: '153 GB',
      when: [{ topic: 'space.read', on: 'lms01', most: 'C:\\Backup' }],
    },
    {
      id: 'backup-away',
      note: 'Last night’s backup went to nas01',
      means: 'That’s where it belongs. It isn’t using this server’s drive.',
      when: [{ topic: 'backup.logged', on: 'lms01', to: 'nas01' }],
    },
    {
      id: 'backup-here',
      note: 'The backup has been kept on this server since Monday',
      means:
        'The job is meant to copy to nas01. When nas01 doesn’t answer it keeps the copy here instead, night after night, until the drive is full.',
      highlight: 'nas01 didn’t answer',
      when: [{ topic: 'backup.logged', on: 'lms01', to: 'here' }],
    },
    {
      id: 'cut-short',
      note: 'Last night’s backup stopped partway: 1.6 GB, where the others are 50',
      means:
        'So it isn’t a copy of anything you could restore. The newest good one is a day older, and there won’t be another until tonight’s works.',
      highlight: 'Stopped',
      when: [{ topic: 'backup.logged', on: 'lms01', whole: false }],
    },
    {
      id: 'storage-silent',
      note: 'The backup storage, nas01, doesn’t answer',
      means: 'It’s off, or it’s off the network. Tonight’s backup can’t get there either.',
      highlight: ['Request timed out.', 'False'],
      when: [
        { topic: 'share.tested', on: 'lms01', server: 'nas01', ok: false },
        { topic: 'ping', on: 'lms01', ip: NAS, ok: false },
      ],
    },
    {
      id: 'storage-answers',
      note: 'The backup storage, nas01, answers',
      means: 'The nightly backup has somewhere to go.',
      highlight: ['Reply from 10.20.6.10', 'True'],
      when: [
        { topic: 'share.tested', on: 'lms01', server: 'nas01', ok: true },
        { topic: 'ping', on: 'lms01', ip: NAS, ok: true },
      ],
    },
    {
      id: 'may-write',
      note: 'The site’s account may write in the uploads folder',
      means: 'Modify includes adding files, so permission isn’t what’s stopping it.',
      highlight: 'Modify',
      when: [{ topic: 'permission.read', on: 'lms01', ok: true }],
      shows: { step: 'write', state: 'working' },
    },
    {
      id: 'nothing-changed',
      note: 'Nobody has changed anything on this server lately',
      means:
        'Not every fault follows a change. Some build up for years, until the day something runs out.',
      when: [{ topic: 'document.read', id: 'change list', proves: 'nothing' }],
    },
    {
      id: 'photos',
      note: 'Welding has asked for photos since Monday',
      means: 'One course is handing in more than it used to. Check whether it still fits.',
      highlight: 'photos of every weld',
      when: [{ topic: 'document.read', id: 'change list', proves: 'photos' }],
    },
    {
      id: 'power-cut',
      note: 'The server room had its power off on Sunday',
      means: 'Not everything comes back on by itself afterwards. Check what’s still off.',
      highlight: 'power off',
      when: [{ topic: 'document.read', id: 'change list', proves: 'power' }],
    },
  ],

  decoys: [
    { id: 'not-allowed', label: 'The site isn’t allowed to write in its uploads folder' },
    { id: 'too-big', label: 'The files are bigger than the site accepts' },
  ],

  fixes: [
    {
      id: 'move-logs',
      label: 'Move the old logs to nas01, and have it done every week',
      actions: [
        {
          do: 'run',
          on: 'lms01',
          command: `robocopy ${LOGS} \\\\nas01\\archive\\lms01-logs /MOV /MINAGE:90 /R:2 /W:5`,
        },
        { do: 'set', thing: 'lms01/log clean-up', control: 'keep', to: '90' },
      ],
      risk: 'Low. Each file is removed from here only after its copy is finished, and the last 90 days stay. At work, you’d ask first how long the centre has to keep its logs.',
      undo: 'Copy them back from nas01, and remove the weekly job.',
      half: 'There’s room now. Nothing keeps the logs from filling the drive again.',
    },
    {
      id: 'raise-limit',
      label: 'Raise the Welding folder’s limit to 40 GB, once whoever set it agrees',
      actions: [
        {
          do: 'run',
          on: 'lms01',
          command: `Set-FsrmQuota -Path "${UPLOADS}\\welding" -Size 40GB`,
        },
      ],
      risk: 'One course can take up more of a drive that they all share. So look at how much is free first. The limit was a decision, so ask before you change it.',
      undo: 'Set it back to 20GB. Files that are already there stay.',
    },
    {
      id: 'storage-on',
      label: 'Switch the backup storage back on',
      actions: [{ do: 'set', thing: 'nas01/power', control: 'button', to: 'on' }],
      risk: 'Very little. At work, you’d ask first whether somebody left it off on purpose.',
      undo: 'Shut it down again.',
    },
    {
      id: 'move-backups',
      label: 'Move the backups on this drive to nas01, where they belong',
      actions: [
        {
          do: 'run',
          on: 'lms01',
          command: 'robocopy C:\\Backup \\\\nas01\\backups /E /MOVE /R:2 /W:5',
        },
      ],
      risk: 'Low. Each file is removed from here only after its copy is finished. If nas01 doesn’t answer, nothing is copied and nothing is removed.',
      undo: 'Copy them back from nas01.',
    },
    {
      id: 'bigger-files',
      label: 'Let the site accept bigger files',
      actions: [{ do: 'set', thing: 'lms01/upload settings', control: 'largest', to: '500' }],
      risk: 'People can send more at once, and the drive fills sooner.',
      undo: 'Set it back to 200 MB.',
    },
    {
      id: 'delete-logs',
      label: 'Delete all the web server’s logs',
      actions: [
        {
          do: 'run',
          on: 'lms01',
          command: 'Remove-Item C:\\inetpub\\logs\\LogFiles\\* -Recurse',
        },
      ],
      risk: 'They’re gone for good, and with them the answer to who used the site, and when.',
      undo: 'There’s no way back.',
      forGood: true,
      harm: 'They’re the record of who used the site, and when. Moving the old ones makes the same room, and nobody has to be told later that they’re gone.',
    },
    {
      id: 'delete-backups',
      label: 'Delete the backups on this drive',
      actions: [{ do: 'run', on: 'lms01', command: 'Remove-Item C:\\Backup\\* -Recurse' }],
      risk: 'They’re gone for good. Find out first how old the copies on nas01 are.',
      undo: 'There’s no way back.',
      forGood: true,
      harm: 'They may be the only recent copies of everyone’s work. And nothing has changed for tonight’s backup, so it lands in the same place.',
    },
  ],

  healthy: {
    now: '2027-01-18T08:20',
    machines: {
      caller: {
        label: 'Dana’s laptop',
        host: 'LT-DANA',
        ip: '10.20.8.51',
        dns: [DNS],
        user: 'dana',
      },
      other: {
        label: 'Priya’s laptop',
        host: 'LT-PRIYA',
        ip: '10.20.8.64',
        dns: [DNS],
        user: 'priya',
      },
      lms01: {
        label: 'Learning site server',
        host: 'LMS01',
        ip: LMS,
        dns: [DNS],
        joined: false,
        services: { W3SVC: 'Running' },
        drives: {
          C: {
            size: 249.4,
            other: 4.6,
            tops: [
              ...['C:\\Windows', 'C:\\Program Files', 'C:\\Users', 'C:\\inetpub\\learning'],
              ...['C:\\inetpub\\logs', 'C:\\Backup'],
            ],
          },
        },
        folders: [
          {
            path: 'C:\\Windows',
            files: [
              {
                name: 'Windows',
                gb: 24.3,
                count: 118_402,
                oldest: '2023-08-20',
                changed: '2027-01-18T07:58:00',
              },
            ],
          },
          {
            path: 'C:\\Program Files',
            files: [
              {
                name: 'Programs',
                gb: 3.2,
                count: 9_316,
                oldest: '2023-08-20',
                changed: '2026-12-08T22:14:00',
              },
            ],
          },
          {
            path: 'C:\\Users',
            files: [
              {
                name: 'Profiles',
                gb: 2.1,
                count: 6_120,
                oldest: '2023-08-20',
                changed: '2027-01-18T07:55:00',
              },
            ],
          },
          {
            path: 'C:\\inetpub\\learning\\site',
            files: [
              {
                name: 'page{n}.html',
                gb: 17.4,
                count: 3_870,
                oldest: '2023-08-21',
                changed: '2027-01-15T16:12:00',
              },
            ],
          },
          ...(
            [
              ['bookkeeping', 4.4, 1_204],
              ['first-aid', 6.2, 1_655],
              ['forklift', 12.8, 2_931],
              ['welding', 9.6, 2_410],
            ] as const
          ).map(([course, gb, count]) => ({
            path: `${UPLOADS}\\${course}`,
            files: [
              {
                name: 'hand-in-{n}.docx',
                gb,
                count,
                oldest: '2023-09-04',
                changed: '2027-01-15T16:40:00',
              },
            ],
          })),
          {
            path: LOGS,
            files: [
              {
                name: 'u_ex{date}.log',
                gb: 12,
                count: 90,
                oldest: '2026-10-21',
                changed: '2027-01-18T08:00:00',
              },
            ],
          },
        ],
        limits: {
          [`${UPLOADS}\\bookkeeping`]: 20,
          [`${UPLOADS}\\first-aid`]: 20,
          [`${UPLOADS}\\forklift`]: 20,
          [`${UPLOADS}\\welding`]: 20,
        },
        tasks: {
          'Clean up web server logs': { on: true, ran: '2027-01-17T03:00:00', at: '03:00' },
          'Nightly backup': { on: true, ran: '2027-01-18T01:00:00', at: '01:00' },
        },
        handIn: {
          folder: UPLOADS,
          largest: 200,
          account: 'IIS AppPool\\Learning',
          tried: 'welding',
        },
      },
      nas01: {
        label: 'Backup storage',
        host: 'NAS01',
        ip: NAS,
        dns: [DNS],
        appliance: true,
        drives: { D: { size: 7_400, other: 3_100, tops: [] } },
        folders: [],
        shares: { backups: 'D:\\backups', archive: 'D:\\archive' },
        nightly: { lms01: ['2027-01-18T01:00:00', '2027-01-17T01:00:00'] },
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          [SITE]: { addresses: [LMS], ttl: 3600 },
          'nas01.centre.test': { addresses: [NAS], ttl: 3600 },
        },
      },
    },
    listeners: [
      { ip: LMS, port: 443, label: 'Learning site', site: SITE },
      { ip: NAS, port: 445, label: 'Shared folders' },
    ],
    documents: { 'change list': { title: 'Change list', rows: [] } },
  },

  lab: {
    title: 'Two ways to run out of space',
    about:
      'A folder that’s reached its limit and a drive that’s full give the same message. You make both on one server, and tell them apart.',
    minutes: 25,
    tried: false,
    needs: [
      'A Windows Server virtual machine with Desktop Experience, which has the usual windows, and 2 GB free on C:. Nothing else should depend on it',
      'An administrator account on it',
    ],
    setUp: [
      {
        do: 'Open Windows PowerShell as administrator. Add File Server Resource Manager, and make a folder to work in.',
        type: [
          'Install-WindowsFeature FS-Resource-Manager -IncludeManagementTools',
          'New-Item C:\\Lab\\Uploads -ItemType Directory',
        ],
        expect: 'Success says True.',
      },
    ],
    breakIt: [
      {
        do: 'First: let the folder hold 100 MB at most.',
        type: ['New-FsrmQuota -Path C:\\Lab\\Uploads -Size 100MB'],
      },
      {
        do: 'Second: make a drive of only 200 MB, and nearly fill it. The first command opens DiskPart, which has a prompt of its own. Type the next five there, then exit.',
        type: [
          'diskpart',
          'create vdisk file=C:\\Lab\\small.vhdx maximum=200',
          'attach vdisk',
          'create partition primary',
          'format fs=ntfs quick label=Small',
          'assign letter=T',
          'exit',
          'fsutil file createnew T:\\filler.bin 160000000',
        ],
        expect: 'A drive called Small (T:) in File Explorer, with little room left.',
      },
    ],
    findIt: [
      {
        do: 'Try to put a 150 MB file in each place.',
        type: [
          'fsutil file createnew C:\\Lab\\Uploads\\big.bin 150000000',
          'fsutil file createnew T:\\big.bin 150000000',
        ],
        expect: 'Both fail, and both say that there isn’t enough space on the disk.',
      },
      {
        do: 'Look at the drives. Which of the two messages is true of its drive?',
        type: ['Get-Volume'],
        expect: 'T: really is almost full. C: has plenty, so something else said no.',
      },
      {
        do: 'Look for a limit on the folder.',
        type: ['Get-FsrmQuota | Format-List Path, Size, Usage, SoftLimit'],
        expect:
          'C:\\Lab\\Uploads, with a Size of 104857600 bytes, which is 100 MB. SoftLimit is False, so it stops people and doesn’t only warn.',
      },
      {
        do: 'Now do the everyday version: find what’s using the space in a folder, biggest first.',
        type: [
          'Get-ChildItem C:\\Lab -Recurse -File | Sort-Object Length -Descending | Select-Object -First 5 Length, FullName',
        ],
        expect: 'small.vhdx is on top. It’s the file that the drive T: lives in.',
      },
    ],
    putItBack: [
      {
        do: 'Remove the limit, and see that a file of the same size goes in now. It has a new name, in case the first try left an empty one behind.',
        type: [
          'Remove-FsrmQuota -Path C:\\Lab\\Uploads',
          'fsutil file createnew C:\\Lab\\Uploads\\big2.bin 150000000',
        ],
      },
      {
        do: 'Take the small drive away. Again, the middle three go in DiskPart.',
        type: [
          'diskpart',
          'select vdisk file=C:\\Lab\\small.vhdx',
          'detach vdisk',
          'exit',
          'Remove-Item C:\\Lab -Recurse',
        ],
      },
    ],
  },

  shift: {
    place: 'learning site',
    asks: 'who',
    chases:
      'Dana again. They all write to me when it fails, so I’d love to have something to tell them.',
  },

  goal: [
    {
      label: 'Have Dana hand in a test file for Welding',
      why: 'That’s what failed. Room on a drive isn’t the same as a file that got saved.',
      action: { do: 'look', at: 'caller/hand in/welding' },
      expect: { topic: 'upload.tried', on: 'caller', course: 'welding', ok: true },
    },
    {
      label: 'Have Priya hand one in for First Aid',
      why: 'It’s a second course and a second person, on the same drive.',
      action: { do: 'look', at: 'other/hand in/first-aid' },
      expect: { topic: 'upload.tried', on: 'other', course: 'first-aid', ok: true },
    },
    {
      label: 'See that tonight’s backup can get to its storage',
      why: 'The backup copies all of this work at one in the morning. When it can’t get to nas01, it keeps its copy on this drive.',
      action: { do: 'run', on: 'lms01', command: 'Test-Path \\\\nas01\\backups' },
      expect: { topic: 'share.tested', on: 'lms01', server: 'nas01', ok: true },
    },
  ],

  causes: [
    {
      id: 'old-logs',
      round: 'guided',
      label: 'Years of web server logs have filled the drive',
      breaks: 'drive',
      says: 'Morning! My students can’t hand in their assignments. The site says there isn’t enough space.',
      thanks: 'Theirs are going in now. Thanks, I’ve got twelve people waiting to do it.',
      stuck: { many: 'everyone', by: 0, says: 'No student could hand in work, on any course.' },
      answers: {
        who: {
          says: 'All of them, I think. Priya’s students get the same thing.',
          facts: ['every-course'],
        },
        message,
        size: {
          says: 'Tiny. A couple of pages and maybe a photo. 5 MB, tops.',
          facts: ['small-files'],
        },
        when: { says: 'Friday. Nobody tried at the weekend.', facts: ['worked-friday'] },
      },
      change: (world) => {
        const server = logs(world, '2023-08-21', 1_247, 164.8);
        if (server.tasks) delete server.tasks['Clean up web server logs'];
        backedUp(world, '2027-01-18');
        changes(world, 'nothing', [
          ['Thursday 14 January, 17:00', 'Projector lamp replaced in Room 4'],
          ['Tuesday 12 January, 09:30', 'Two new laptops for the front desk'],
        ]);
      },
      path: [
        { ask: 'who' },
        { ask: 'message' },
        { ask: 'size' },
        { check: 'site-log' },
        { mark: 'upload', as: 'working' },
        { check: 'site-limit' },
        { mark: 'size', as: 'working' },
        { check: 'limits' },
        { mark: 'quota', as: 'working' },
        { check: 'free' },
        { check: 'sizes' },
        { mark: 'drive', as: 'broken' },
      ],
      provenBy: [['drive-full', 'logs-most']],
      doubts: {
        'drive-full': 'Is there any room left on the drive?',
        'logs-most': 'What’s using all that space?',
      },
      notThese: {
        'course-limit': noLimit,
        'backup-here': backupsAway,
        'not-allowed': allowed,
        'too-big': small,
      },
      solvedBy: [['move-logs']],
      writeUp: {
        cause:
          'The learning site’s web server keeps a log file for every day, and nothing ever removed the old ones. More than three years of them, 165 GB, had filled the drive, so nobody could save anything on it.',
        fix: 'Moved the logs older than 90 days to nas01, and set up a weekly job that does the same. Handed in a test file for two courses.',
        prevent:
          'An alert when a server’s drive is 80% full. That would have said so months ago, on a quiet day.',
        mention: [
          'Every course was refused, and no folder had reached its limit',
          'The logs were moved, not deleted',
          'What keeps it from filling up again',
        ],
      },
    },
    {
      id: 'course-limit',
      round: 'hints',
      label: 'One course’s folder has reached the limit someone set on it',
      breaks: 'quota',
      says: 'Hi, it’s Dana. My students can’t hand in their work. It says there isn’t enough space.',
      thanks: 'That works. I’ll tell them to try again.',
      stuck: { many: 'some', by: 0, says: 'One course’s students couldn’t hand in their work.' },
      answers: {
        who: {
          says: 'It’s my Welding group. I asked Priya, and hers got theirs in at lunch.',
          facts: ['one-course'],
        },
        message,
        size: {
          says: 'Never more than 5 MB. It’s a page, and since Monday a photo of every weld.',
          facts: ['small-files', 'photos'],
        },
        when: {
          says: 'This morning. The first ten or so got theirs in, and then it stopped.',
          facts: ['worked-today'],
        },
      },
      change: (world) => {
        world.now = '2027-02-24T13:10';
        const server = logs(world, '2026-11-27', 90, 12);
        const welding = need(
          server.folders?.find(({ path }) => path === `${UPLOADS}\\welding`)?.files[0],
          'welding',
        );
        Object.assign(welding, { gb: 20, count: 4_580, changed: '2027-02-24T10:52:00' });
        backedUp(world, '2027-02-24');
        changes(world, 'photos', [
          ['Monday 22 February, 08:00', 'Welding: assignments now ask for photos of every weld'],
          ['Friday 19 February, 15:00', 'New mice in Room 12'],
        ]);
      },
      path: [
        { ask: 'who' },
        { ask: 'when' },
        { check: 'try-other' },
        { mark: 'drive', as: 'working' },
        { check: 'limits' },
        { mark: 'quota', as: 'broken' },
      ],
      provenBy: [['limit-reached']],
      doubts: {
        'limit-reached':
          'One course is refused and another isn’t, on the same drive. What does the one have that the other doesn’t?',
      },
      notThese: {
        'old-logs': {
          says: 'The drive has plenty of room, and another course can still save to it.',
          facts: ['drive-roomy', 'other-takes'],
        },
        'backup-here': backupsAway,
        'not-allowed': allowed,
        'too-big': small,
      },
      solvedBy: [['raise-limit']],
      notYet: [
        {
          after: 'move-logs',
          says: 'There was room on the drive before that, too. It’s one folder that’s full.',
        },
      ],
      writeUp: {
        cause:
          'Each course’s folder may hold 20 GB. Welding started to ask for photos on Monday, and its folder reached the limit this morning. Windows gives the same message for that as for a full drive, though the drive was more than half empty.',
        fix: 'Asked whoever set the limit, then raised it for that one folder to 40 GB. Handed in a test file for two courses.',
        prevent:
          'File Server Resource Manager can send an e-mail when a folder reaches 85% of its limit. And when a course changes what it asks for, check that it still fits.',
        mention: [
          'Only one course was refused, and another could still save to the same drive',
          'The limit was somebody’s decision, so they were asked first',
          'A warning before the next folder fills up',
        ],
      },
    },
    {
      id: 'backup-here',
      round: 'solo',
      label: 'The nightly backup is filling this drive, because its own storage is off',
      breaks: 'drive',
      says: 'Morning. Students can’t hand anything in. It says there isn’t enough space.',
      thanks: 'It’s going through. So it won’t do this again tomorrow? Good.',
      stuck: { many: 'everyone', by: 0, says: 'No student could hand in work, on any course.' },
      answers: {
        who: {
          says: 'Everybody’s. Marcus has had three people at his door about it.',
          facts: ['every-course'],
        },
        message,
        size: { says: 'Just worksheets. 5 MB would be a big one.', facts: ['small-files'] },
        when: { says: 'It was fine yesterday.', facts: ['worked-yesterday'] },
      },
      change: (world) => {
        world.now = '2027-04-15T08:10';
        const server = logs(world, '2027-01-16', 90, 12);
        backedUp(world, '2027-04-11');
        need(world.machines?.nas01, 'nas01').off = true;
        const night = (day: string, gb: number) => ({
          path: `C:\\Backup\\lms01\\${day}`,
          files: [{ name: 'learning.zip', gb, changed: `${day}T01:00:00` }],
        });
        server.folders?.push(
          night('2027-04-12', 50.4),
          night('2027-04-13', 50.4),
          night('2027-04-14', 50.4),
          night('2027-04-15', 1.6), // what was left
        );
        changes(world, 'power', [
          ['Sunday 11 April, 13:00', 'Server room: power off for an hour, for the electrician'],
          ['Wednesday 7 April, 16:00', 'Welding moved to Room 6'],
        ]);
      },
      path: [
        { ask: 'who' },
        { ask: 'when' },
        { check: 'free' },
        { check: 'sizes' },
        { check: 'backup-log' },
        { check: 'storage' },
        { mark: 'drive', as: 'broken' },
      ],
      provenBy: [
        ['backup-most', 'storage-silent'],
        ['backup-here', 'storage-silent'],
        ['backup-most', 'backup-here'],
      ],
      doubts: {
        'backup-most': 'What’s using the space on this drive?',
        'backup-here': 'Where has the backup been going, and since when?',
        'storage-silent': 'Why would a backup end up on the server it’s a copy of?',
      },
      notThese: {
        'old-logs': {
          says: 'The backups are the biggest thing on the drive, by far. The logs are a twentieth of it.',
          facts: ['backup-most'],
        },
        'course-limit': noLimit,
        'not-allowed': allowed,
        'too-big': small,
      },
      solvedBy: [['storage-on', 'move-backups']],
      notYet: [
        {
          after: 'move-backups',
          says: 'Nothing has moved. The backups can’t go to nas01 while it doesn’t answer.',
        },
        {
          after: 'storage-on',
          says: 'Tonight’s backup has somewhere to go. This drive is still as full as it was.',
        },
      ],
      writeUp: {
        cause:
          'The backup storage, nas01, stayed off after Sunday’s power cut. With nowhere to go, the nightly backup kept its copies on the web server’s own drive, 50 GB a night, and last night the drive ran out.',
        fix: 'Switched nas01 on, checked that the server could open its shared folder, and moved the four copies there. Last night’s is incomplete, so tonight’s is the next full one. Handed in a test file for two courses.',
        prevent:
          'An alert when a backup doesn’t land where it should, on the first night. Set nas01 to switch itself on when the power comes back, and put it on the list of things to check after a power cut.',
        mention: [
          'The backups had arrived one a night since the power was off',
          'nas01 was on again before anything was moved',
          'Last night’s copy is incomplete',
        ],
      },
    },
  ],

  sources: [
    {
      title: 'User-level administration of disk quotas, Win32 documentation',
      url: 'https://learn.microsoft.com/en-us/windows/win32/fileio/user-level-administration-of-disk-quotas',
      checks: 'Going over a quota gives a program the same error as a full disk, ERROR_DISK_FULL',
    },
    {
      title: 'System error codes, 0 to 499',
      url: 'https://learn.microsoft.com/en-us/windows/win32/debug/system-error-codes--0-499-',
      checks: 'The words for error 112: “There is not enough space on the disk.”',
    },
    {
      title: 'File Server Resource Manager: create a quota template',
      url: 'https://learn.microsoft.com/en-us/windows-server/storage/fsrm/create-quota-template',
      checks: 'A hard quota stops people from saving files, and can send an e-mail before that',
    },
    {
      title: 'Managing IIS log file storage',
      url: 'https://learn.microsoft.com/en-us/iis/manage/provisioning-and-managing-iis/managing-iis-log-file-storage',
      checks:
        'Where IIS keeps its logs, that they pile up, and moving or deleting old ones on a schedule',
    },
    {
      title: 'robocopy',
      url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/robocopy',
      checks: '/MOV and /MOVE remove a file after it’s copied. What /MINAGE, /R and /W do',
    },
  ],
};
