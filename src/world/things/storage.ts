import type { Amount, Machine, Row, World } from '../../engine/contract';
import { when } from '../powershell/format';
import {
  allFolders,
  copyOf,
  dayOf,
  foldersAt,
  follow,
  free,
  inGB,
  inside,
  isAt,
  last,
  newest,
  noRoom,
  overLimit,
  parent,
  putBack,
  room,
  siteSize,
  sizeOf,
  within,
} from '../storage';
import type { Look, Thing } from '../thing';

/**
 * Files and where they're kept: a site that people send work to, a shared drive, and the copies.
 *
 * Looks: 'caller/hand in/welding', 'lms01/site log', 'lms01/upload settings',
 * 'lms01/folder permissions', 'lms01/folder sizes', 'lms01/folder limits', 'lms01/backup log',
 * 'caller/shared drive', 'caller/open folder', 'caller/recycle bin', 'files01/previous versions'
 * and 'files01/backup history'.
 * Changes: 'lms01/upload settings', 'lms01/log clean-up', 'nas01/power', and 'files01/copies',
 * which puts a folder back.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [on = '', what = '', which = ''] = at.split('/');
    const machine = world.machines?.[on];
    return machine && looks[what]?.({ world, on, machine, which });
  },

  set: (world, { thing: named, control, to }) => {
    const [on = '', what = ''] = named.split('/');
    const machine = world.machines?.[on];
    return machine && sets[`${what} ${control}`]?.({ world, on, machine, which: to });
  },
};

interface At {
  world: World;
  on: string;
  machine: Machine;
  which: string;
}

/** 'first-aid' is First Aid. */
const titled = (name: string) =>
  name.replace(/-/g, ' ').replace(/(^| )\w/g, (letter) => letter.toUpperCase());

/** How big the file is that people try with, in MB. */
const TRIED = 3;

const looks: Record<string, (at: At) => Look | undefined> = {
  'hand in': ({ world, on, which }) => {
    const [key, site] = Object.entries(world.machines ?? {}).find(([, each]) => each.handIn) ?? [];
    if (!key || !site?.handIn) return undefined;
    const refused = noRoom(site, `${site.handIn.folder}\\${which}`, TRIED);
    return {
      show: {
        as: 'browser',
        address: `https://lms.centre.test/${which}/hand-in`,
        title: `${titled(which)}: hand in your work`,
        lines: refused
          ? ['test.docx, 3 MB', 'Sorry, your file couldn’t be saved. There isn’t enough space.']
          : ['test.docx, 3 MB', 'Your file has been handed in.'],
      },
      observed: [{ topic: 'upload.tried', on, course: which, ok: !refused }],
    };
  },

  'site log': ({ world, on, machine }) => {
    const { handIn } = machine;
    if (!handIn) return undefined;
    const folder = `${handIn.folder}\\${handIn.tried}`;
    const refused = noRoom(machine, folder, TRIED);
    return {
      show: {
        as: 'document',
        title: `${machine.label}: the site’s own log`,
        rows: [
          [`Last file sent, ${world.now.slice(11)}`, `${titled(handIn.tried)}, ${TRIED} MB`],
          ['Received', `All ${TRIED} MB`],
          ['Saving it to', folder],
          ['Result', refused ? 'There is not enough space on the disk.' : 'Saved.'],
        ],
      },
      observed: [
        { topic: 'upload.received', on },
        { topic: 'upload.logged', on, ok: !refused },
      ],
    };
  },

  'upload settings': ({ on, machine }) => {
    const { largest = 0 } = machine.handIn ?? {};
    return {
      show: {
        as: 'document',
        title: `${machine.label}: the site’s settings`,
        rows: [['Largest file it accepts', `${largest} MB`]],
      },
      observed: [{ topic: 'upload.limit', on, mb: largest }],
    };
  },

  'folder permissions': ({ on, machine }) => {
    const { handIn, shares = {} } = machine;
    const [who, path = ''] = handIn
      ? [handIn.account, handIn.folder]
      : ['CENTRE\\Instructors', shares.Courses];
    return {
      show: {
        as: 'document',
        title: `${path}: Properties > Security`,
        rows: [
          ['SYSTEM', 'Full control'],
          [`${machine.host}\\Administrators`, 'Full control'],
          [who, 'Modify, Read & execute, List folder contents, Read, Write'],
        ],
      },
      observed: [{ topic: 'permission.read', on, ok: true }],
    };
  },

  'folder sizes': ({ on, machine }) => {
    const [[letter, drive] = []] = Object.entries(machine.drives ?? {});
    if (!letter || !drive) return undefined;
    const folders = machine.folders ?? [];
    const left = free(machine, letter);
    const tops = drive.tops
      .map((path) => ({ path, gb: sizeOf(folders, path) }))
      .filter(({ gb }) => gb > 0)
      .sort((a, b) => b.gb - a.gb);
    const rest = drive.size - left - tops.reduce((sum, { gb }) => sum + gb, 0);
    const line = (name: string, gb: number, detail?: string): Amount => ({
      name,
      says: inGB(gb),
      full: gb / drive.size,
      ...(detail && { detail }),
    });
    return {
      show: {
        as: 'amounts',
        title: `${machine.label}: what’s on drive ${letter}:, which holds ${inGB(drive.size)}`,
        about: 'A program such as WinDirStat reads every folder and adds it up. It takes a while.',
        rows: [
          ...tops.map(({ path, gb }) => line(path, gb, dates(machine, path))),
          line('Everything else', rest),
          line('Free', left),
        ],
      },
      observed: [
        { topic: 'drive.read', on, letter, room: room(machine, letter) },
        { topic: 'space.read', on, most: tops[0]?.path ?? '' },
      ],
    };
  },

  'folder limits': ({ on, machine }) => ({
    show: {
      as: 'amounts',
      title: `${machine.label}: File Server Resource Manager > Quotas`,
      rows: Object.entries(machine.limits ?? {}).map(([path, most]) => {
        const used = sizeOf(machine.folders ?? [], path);
        return {
          name: path,
          says: `${inGB(used)} of ${most} GB`,
          full: used / most,
          detail: `${Math.round((used / most) * 100)}% used, hard limit`,
        };
      }),
    },
    observed: overLimit(on, machine),
  }),

  'backup log': ({ world, on, machine }) => {
    const kept = nights(world, on);
    const [latest] = kept;
    return {
      show: {
        as: 'amounts',
        title: `${machine.label}: the nightly backup’s own log`,
        about: 'It copies the site and everything handed in, at one in the morning.',
        rows: kept.map(({ at, gb, here }) => ({
          name: day(at),
          says: here ? `C:\\Backup\\${on}, ${inGB(gb)}` : `\\\\nas01\\backups\\${on}`,
          detail: !here
            ? 'Finished'
            : `nas01 didn’t answer, so it’s kept on this server${
                gb < siteSize(machine) - 0.1
                  ? '. Stopped: there is not enough space on the disk'
                  : ''
              }`,
        })),
      },
      observed: latest
        ? [{ topic: 'backup.logged', on, to: latest.here ? 'here' : 'nas01', past: true }]
        : [],
    };
  },

  'shared drive': ({ world, on }) => {
    const place = follow(world, on, 'S:');
    if (!place || place === 'no server') return undefined;
    const names = inside(world, place)?.folders.map(({ name }) => name) ?? [];
    const { lost = '' } = world;
    const there = isAt(parent(lost), place.path) && names.includes(last(lost));
    return {
      show: {
        as: 'document',
        title: 'This PC > Courses (\\\\files01) (S:)',
        rows: names.map((name): Row => [name, 'File folder']),
      },
      observed: [
        { topic: 'share.opened', on, ok: true },
        { topic: 'folder.seen', on, there },
      ],
    };
  },

  'open folder': ({ world, on }) => {
    const { lost = '' } = world;
    const place = follow(world, on, `S:\\${last(lost)}`);
    const found = place && place !== 'no server' ? inside(world, place) : undefined;
    const kept = Object.values(world.machines ?? {})
      .flatMap(({ folders = [] }) => folders)
      .find(({ path }) => isAt(path, lost));
    return {
      show: {
        as: 'document',
        title: `S:\\${last(lost)}`,
        rows: found
          ? [
              ...found.folders.map(({ name }): Row => [name, 'File folder']),
              ...found.files.map(
                ({ name, changed }): Row => [
                  name,
                  `Changed ${when(changed).replace(/:\d\d /, ' ')}`,
                ],
              ),
            ]
          : [['Windows can’t find it', `S:\\${last(lost)} isn’t there`]],
      },
      observed: [
        {
          topic: 'folder.opened',
          on,
          ok: !!found,
          ...(kept?.asOf && { from: kept.asOf }),
        },
      ],
    };
  },

  'recycle bin': ({ on, machine }) => ({
    show: {
      as: 'document',
      title: `${machine.label}: Recycle Bin`,
      rows: [['Old timetable.xlsx', 'Deleted from C:\\Users\\Priya\\Desktop']],
    },
    observed: [{ topic: 'bin.read', on, there: false }],
  }),

  'previous versions': ({ world, on, machine }) => {
    const { lost = '' } = world;
    const taken = machine.snapshots ?? [];
    const has = (at: string) => foldersAt(machine, lost, at).length > 0;
    const newestWith = taken.find(has);
    return {
      show: {
        as: 'amounts',
        title: `${machine.label}: D:\\Courses, Previous Versions`,
        about: `Windows keeps a copy at seven and at noon on weekdays, until it runs out of room for them. The oldest goes first.`,
        rows: taken.map((at) => ({
          name: day(at),
          says: `${last(lost)}: ${has(at) ? 'in it' : 'not in it'}`,
        })),
      },
      observed: [
        {
          topic: 'snapshots.read',
          on,
          has: !!newestWith,
          ...(newestWith && { at: newestWith }),
        },
      ],
    };
  },

  'backup history': ({ world, on, machine }) => {
    const { lost = '' } = world;
    const [name = '', task] = Object.entries(machine.tasks ?? {})[0] ?? [];
    const kept = store(world, on)?.nightly?.[on] ?? [];
    const has = (at: string) => foldersAt(machine, lost, at).length > 0;
    const newestWith = kept.find(has);
    return {
      show: {
        as: 'amounts',
        title: `${machine.label}: backups on nas01`,
        about: task?.on
          ? `The job “${name}” runs next at ${clock(task.at)} tonight.`
          : `The job “${name}” is switched off. It won’t run again until someone switches it on.`,
        rows: [
          { name: 'Today', says: day(world.now).split(',').slice(0, 2).join(',') },
          ...kept.slice(0, 5).map((at) => ({
            name: day(at),
            says: `${last(lost)}: ${has(at) ? 'in it' : 'not in it'}`,
          })),
        ],
      },
      observed: [
        ...(newestWith
          ? [{ topic: 'backup.listed', on, fresh: nightsBetween(newestWith, world.now) < 3 }]
          : []),
        { topic: 'backup.next', on, set: !!task?.on },
      ],
    };
  },
};

const sets: Record<string, (at: At) => Look | undefined> = {
  'upload settings largest': ({ on, machine, which }) => ({
    says: {
      where: `${machine.label}, the site’s settings`,
      does: `set the largest file to ${which} MB`,
    },
    show: {
      as: 'document',
      title: machine.label,
      rows: [['Largest file it accepts', `${which} MB`]],
    },
    change: (draft) => {
      const site = draft.machines?.[on]?.handIn;
      if (site) site.largest = Number(which);
    },
  }),

  'log clean-up keep': ({ on, machine, which }) => ({
    says: {
      where: `${machine.label}, Task Scheduler`,
      does: `every Sunday, move web server logs older than ${which} days to \\\\nas01\\archive`,
    },
    show: {
      as: 'document',
      title: `${machine.label}: Task Scheduler`,
      rows: [
        ['Clean up web server logs', `Every Sunday. Keeps ${which} days here, and moves the rest`],
      ],
    },
    change: (draft) => {
      const server = draft.machines?.[on];
      const ran = draft.now;
      if (server && !server.tasks?.['Clean up web server logs']?.on) {
        server.tasks = {
          ...server.tasks,
          'Clean up web server logs': { on: true, ran, at: '03:00' },
        };
      }
    },
  }),

  'power button': ({ on, machine, which }) => ({
    says: {
      where: 'The server room',
      does: `press the power button on ${machine.host.toLowerCase()}`,
    },
    show: {
      as: 'document',
      title: machine.label,
      rows: [['Its lights', which === 'on' ? 'On. It answers after a few minutes' : 'Off']],
    },
    change: (draft) => {
      const pressed = draft.machines?.[on];
      if (pressed && which === 'on') delete pressed.off;
    },
  }),

  // Out of a copy, to a folder that isn't shared, so that it can be looked at first.
  'copies snapshot': (at) => takeOut(at, 'snapshot'),
  'copies backup': (at) => takeOut(at, 'backup'),

  'copies everything': ({ world, on, machine }) => {
    const [newestCopy = ''] = machine.snapshots ?? [];
    return {
      says: {
        where: `${machine.label}, D:\\Courses: Properties > Previous Versions`,
        does: `Restore all of D:\\Courses from ${day(newestCopy)}`,
      },
      show: {
        as: 'document',
        title: 'D:\\Courses',
        rows: [['Restored', `Every file is as it was at ${day(newestCopy)}`]],
      },
      change: (draft) => {
        const server = draft.machines?.[on];
        if (server) putBack(draft, on, world.lost ?? '', newestCopy);
        for (const each of server?.folders ?? []) {
          if (within(each.path, 'D:\\Courses')) each.asOf = newestCopy;
        }
      },
    };
  },
};

/** Copies the lost folder out of the newest copy that has it, into a folder nobody else sees. */
function takeOut({ world, on, machine, which: to }: At, kept: 'snapshot' | 'backup'): Look {
  const { lost = '' } = world;
  const at = copyOf(world, on, lost, kept);
  const where =
    kept === 'snapshot'
      ? `${machine.label}, D:\\Courses: Properties > Previous Versions`
      : `\\\\nas01\\backups\\${on}`;
  const called = kept === 'snapshot' ? 'snapshot' : 'backup';
  return {
    says: {
      where,
      does: at
        ? `copy “${last(lost)}” from ${day(at)} to ${to}`
        : `copy “${last(lost)}” from the newest ${called} that has it to ${to}`,
    },
    show: {
      as: 'document',
      title: at ? `${to}\\${last(lost)}` : where,
      rows: at
        ? (foldersAt(machine, lost, at)[0]?.files ?? []).map(
            ({ name, changed }): Row => [name, `Changed ${when(changed).replace(/:\d\d /, ' ')}`],
          )
        : [['Nothing to copy', `No ${called} has “${last(lost)}” in it`]],
    },
    ...(at && {
      change: (draft: World) => {
        const server = draft.machines?.[on];
        if (!server) return;
        const copied = foldersAt(server, lost, at).map((each) => ({
          ...each,
          path: to + each.path.slice(parent(lost).length),
          since: draft.now,
          asOf: at,
        }));
        server.folders = [
          ...(server.folders ?? []).filter((each) => !within(each.path, `${to}\\${last(lost)}`)),
          ...copied,
        ];
      },
    }),
  };
}

/** The computer that holds a server's backups. */
const store = (world: World, on: string) =>
  Object.values(world.machines ?? {}).find(({ nightly }) => nightly?.[on]);

/** Each night's backup of a server, newest first, and where the job put it at the time. */
function nights(world: World, on: string) {
  const machine = world.machines?.[on];
  if (!machine) return [];
  const holder = store(world, on);
  const away = (holder?.nightly?.[on] ?? []).map(dayOf);
  // Ones that were kept here count as that, wherever they have been moved to since.
  return [machine, ...(holder ? [holder] : [])]
    .flatMap((each) => allFolders(world, each))
    .filter(({ path }) => /\\\d{4}-\d\d-\d\d$/.test(path))
    .map(({ path, files }) => ({
      at: files[0]?.changed ?? '',
      gb: files.reduce((sum, { gb }) => sum + gb, 0),
      here: !away.includes(last(path)),
    }))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 7);
}

/** 'Files from 2023-08-21 to 2027-01-18', or nothing when their dates say nothing. */
function dates(machine: Machine, path: string): string | undefined {
  const sets = (machine.folders ?? [])
    .filter((each) => within(each.path, path))
    .flatMap(({ files }) => files);
  const first = sets.map(({ oldest, changed }) => dayOf(oldest ?? changed)).sort()[0];
  const latest = dayOf(newest(machine.folders ?? [], path));
  const count = sets.reduce((sum, each) => sum + (each.count ?? 1), 0);
  return first && `${count.toLocaleString('en-CA')} files, from ${first} to ${latest}`;
}

const nightsBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${dayOf(to)}T00:00Z`) - Date.parse(`${dayOf(from)}T00:00Z`)) / 86_400_000,
  );

/** 'Thursday 15 April, 01:00' */
function day(at: string): string {
  const date = new Date(`${dayOf(at)}T00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString('en-CA', { timeZone: 'UTC', ...options });
  return `${part({ weekday: 'long' })} ${date.getUTCDate()} ${part({ month: 'long' })}, ${at.slice(11, 16)}`;
}

const clock = (at: string) => at.replace(/^0/, '');
