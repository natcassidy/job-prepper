import type { FileSet, Observation, World } from '../../engine/contract';
import type { Call, Command, Output, Seen } from '../command';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';
import {
  addFiles,
  allFolders,
  byAge,
  follow,
  type Inside,
  inside,
  isAt,
  last,
  moveTo,
  type Place,
  parent,
  within,
} from '../storage';
import { PENDING, waiting } from '../updates';
import { listStore, storePaths } from './certificates';

const learn = 'https://learn.microsoft.com/powershell/module/microsoft.powershell.management';

const hostsFile = 'c:\\windows\\system32\\drivers\\etc\\hosts';

// The comments Windows puts in the file. Everything a PC really uses comes after them.
const comments = `# Copyright (c) 1993-2009 Microsoft Corp.
#
# This is a sample HOSTS file used by Microsoft TCP/IP for Windows.
#
# This file contains the mappings of IP addresses to host names. Each
# entry should be kept on an individual line. The IP address should
# be placed in the first column followed by the corresponding host name.
# The IP address and the host name should be separated by at least one
# space.
#
# Additionally, comments (such as these) may be inserted on individual
# lines or following the machine name denoted by a '#' symbol.
#
# For example:
#
#      102.54.94.97     rhino.acme.com          # source server
#       38.25.63.10     x.acme.com              # x client host

# localhost name resolution is handled within DNS itself.
#       127.0.0.1       localhost
#       ::1             localhost`.split('\n');

/** Files and folders: reading, listing, copying and moving them. */
export const commands: Command[] = [
  {
    name: 'Get-Content',
    aliases: ['cat', 'type', 'gc'],
    summary: 'Read a file, such as a PC’s own address list',
    example: 'Get-Content C:\\Windows\\System32\\drivers\\etc\\hosts -Tail 4',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.management/get-content',
    paths: ['C:\\Windows\\System32\\drivers\\etc\\hosts'],
    params: [
      { name: 'Path', position: 0 },
      { name: 'Tail', aliases: ['Last'] },
      { name: 'TotalCount', aliases: ['First', 'Head'] },
      { name: 'Raw', isSwitch: true },
    ],
    errorId: 'Microsoft.PowerShell.Commands.GetContentCommand',
    run: ({ on, machine, line, get }) => {
      const path = get('Path') ?? '';
      if (path.replace(/\//g, '\\').toLowerCase() !== hostsFile) {
        return {
          text: psError({
            from: 'Get-Content',
            message: `Cannot find path '${path}' because it does not exist.`,
            line,
            about: `ObjectNotFound: (${path}:String) [Get-Content], ItemNotFoundException`,
            id: 'PathNotFound,Microsoft.PowerShell.Commands.GetContentCommand',
          }),
          note: 'The file this console can read is C:\\Windows\\System32\\drivers\\etc\\hosts.',
        };
      }
      const entries = Object.entries(machine.hosts ?? {}).map(
        ([name, address]) => `${address.padEnd(15)} ${name}`,
      );
      const lines = [...comments, ...entries];
      const tail = Number(get('Tail') ?? lines.length);
      const head = Number(get('TotalCount') ?? lines.length);
      const shown = get('Tail')
        ? lines.slice(Math.max(0, lines.length - tail))
        : lines.slice(0, head);
      const seen = entries.filter((entry) => shown.includes(entry)).length;
      // Only a look that reaches the end of the file proves what's in it.
      const complete = shown.at(-1) === lines.at(-1) && shown.length >= entries.length;
      return {
        text: shown.join('\n'),
        observed: complete ? [{ topic: 'hosts.read', on, entries: seen }] : [],
      };
    },
  },
  {
    name: 'Get-ChildItem',
    aliases: ['dir', 'ls', 'gci'],
    summary:
      'List a folder, or a certificate store. -Recurse takes every folder in it, -Filter finds a name',
    example: 'Get-ChildItem C:\\Reports -Recurse -Filter "*2026*" | Sort-Object LastWriteTime',
    source: `${learn}/get-childitem`,
    params: [
      { name: 'Path', position: 0 },
      { name: 'Filter', position: 1 },
      { name: 'Recurse', isSwitch: true, aliases: ['s'] },
      { name: 'Directory', isSwitch: true, aliases: ['ad'] },
      { name: 'File', isSwitch: true, aliases: ['af'] },
      { name: 'Force', isSwitch: true },
    ],
    paths: (world, on) => [
      ...storePaths,
      ...Object.keys(world.machines?.[on]?.drives ?? {}).map((letter) => `${letter}:\\`),
      ...foldersOn(world, on),
    ],
    errorId: 'Microsoft.PowerShell.Commands.GetChildItemCommand',
    run: (call) => {
      const path = call.get('Path') ?? '';
      const drives = Object.keys({ ...call.machine.drives, ...call.machine.maps });
      if (/^cert:/i.test(path) || drives.length === 0) return listStore(call, path);
      return path
        ? listFolder(call, path)
        : { text: '', note: `Say which folder. This computer has ${drives.join(':\\ and ')}:\\.` };
    },
  },
  {
    name: 'Test-Path',
    summary: 'See whether something is there: a folder, or a key in the registry',
    example: 'Test-Path \\\\files01\\Courses',
    source: `${learn}/test-path`,
    params: [{ name: 'Path', position: 0, aliases: ['LiteralPath'] }],
    paths: (world, on) => [
      ...(world.machines?.[on]?.updates ? [PENDING] : []),
      ...foldersOn(world, on),
    ],
    errorId: 'Microsoft.PowerShell.Commands.TestPathCommand',
    run: ({ world, on, machine, get }) => {
      const typed = get('Path');
      if (!typed) return { text: '', note: 'Say which folder to look for.' };
      if (/^hk/i.test(typed)) {
        if (typed.toLowerCase() !== PENDING.toLowerCase()) {
          return { text: '', note: `This console knows one key in the registry: ${PENDING}` };
        }
        const pending = waiting(machine).length > 0;
        return {
          text: pending ? 'True' : 'False',
          observed: [{ topic: 'restart.pending', on, pending }],
        };
      }
      const place = follow(world, on, typed);
      const there = !!place && place !== 'no server' && !!inside(world, place);
      const server = /^\\\\([^\\]+)/
        .exec(typed)?.[1]
        ?.toLowerCase()
        .replace(/\.centre\.test$/, '');
      return {
        text: there ? 'True' : 'False',
        observed: [...(server ? [{ topic: 'share.tested', on, server, ok: there }] : [])],
        ...(place === 'no server' && {
          note: 'False can mean that the folder isn’t there, or that the server didn’t answer.',
        }),
      };
    },
  },
  {
    name: 'robocopy',
    summary: 'Copy a folder. /MOV and /MOVE remove each file here once it’s copied',
    example: 'robocopy C:\\Reports \\\\files01\\Courses\\Reports /E /R:2 /W:5',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/robocopy',
    paths: foldersOn,
    run: copy,
  },
  {
    name: 'Move-Item',
    aliases: ['mi', 'move', 'mv'],
    summary: 'Move a folder to somewhere else on the same drive',
    example: 'Move-Item "C:\\Reports\\Old" "C:\\Archive"',
    source: `${learn}/move-item`,
    params: [
      { name: 'Path', position: 0 },
      { name: 'Destination', position: 1 },
    ],
    paths: foldersOn,
    errorId: 'Microsoft.PowerShell.Commands.MoveItemCommand',
    run: move,
  },
  {
    name: 'Remove-Item',
    aliases: ['del', 'erase', 'rd', 'ri', 'rm', 'rmdir'],
    summary: 'Delete a folder for good. Nothing typed here goes to the Recycle Bin',
    example: 'Remove-Item "C:\\Reports\\Old" -Recurse',
    source: `${learn}/remove-item`,
    params: [
      { name: 'Path', position: 0 },
      { name: 'Recurse', isSwitch: true },
      { name: 'Force', isSwitch: true },
    ],
    paths: foldersOn,
    errorId: 'Microsoft.PowerShell.Commands.RemoveItemCommand',
    run: ({ world, on, line, get, has }) => {
      // C:\Logs\* is everything in the folder. Here that comes to the same as the folder itself.
      const typed = (get('Path') ?? '').replace(/\\\*$/, '');
      const place = follow(world, on, typed);
      if (!place || place === 'no server' || !inside(world, place)) {
        return notThere('Remove-Item', typed, line);
      }
      if (!has('Recurse')) {
        return {
          text: '',
          note: 'It isn’t empty, so it asks whether you’re sure. -Recurse says yes.',
        };
      }
      return {
        text: '',
        change: (draft) => {
          const machine = draft.machines?.[place.key];
          if (!machine) return;
          const goes = (each: { path: string }) => within(each.path, place.path);
          machine.went = [
            ...(machine.went ?? []),
            ...(machine.folders ?? []).filter(goes).map((each) => ({ ...each, until: draft.now })),
          ];
          machine.folders = machine.folders?.filter((each) => !goes(each)) ?? [];
        },
      };
    },
  },
];

/** The folders on this computer's own drives, for Tab. Where they lead is for the learner to see. */
function foldersOn(world: World, on: string): string[] {
  const machine = world.machines?.[on];
  return machine ? allFolders(world, machine).map(({ path }) => path) : [];
}

function notThere(from: string, path: string, line: string): Output {
  const verb = from.replace('-', '');
  return {
    text: psError({
      from,
      message: `Cannot find path '${path}' because it does not exist.`,
      line,
      about: `ObjectNotFound: (${path}:String) [${from}], ItemNotFoundException`,
      id: `PathNotFound,Microsoft.PowerShell.Commands.${verb}Command`,
    }),
  };
}

/** How many lines of a long list this console shows. */
const ENOUGH = 15;

interface Entry {
  Directory: string;
  Mode: string;
  LastWriteTime: string;
  LastWriteTimeString: string;
  Length: string;
  Name: string;
  FullName: string;
}

/** What a name with a space in it does without quotes. It's the slip that everybody makes. */
const spaced = (typed: string) =>
  `The space ended the name there, so it looked for “${typed}”. A name with a space in it needs quotes around it.`;

function listFolder({ world, on, line, get, has }: Call, typed: string): Output {
  const place = follow(world, on, typed);
  // A second word goes to -Filter, so half a name lands there.
  const cut = !/['"]/.test(line) && !/-fi/i.test(line) && !!get('Filter');
  if (place === 'no server') {
    const note = cut
      ? spaced(typed)
      : typed.startsWith('\\\\')
        ? 'That server didn’t answer.'
        : 'Say where it is from the start, such as D:\\Courses.';
    return { ...notThere('Get-ChildItem', typed, line), note };
  }
  const found = place && inside(world, place);
  if (!place || !found) {
    return { ...notThere('Get-ChildItem', typed, line), ...(cut && { note: spaced(typed) }) };
  }
  const filter = get('Filter');
  const wanted = wildcard(filter ?? '*');
  const shown = typed.replace(/\\+$/, '');
  const every = has('Recurse') ? deep(world, place, shown) : [{ from: shown, ...found }];
  const entries = every
    .flatMap(({ from, folders, files }): Entry[] => [
      ...(has('File')
        ? []
        : folders.map(({ name, changed }) => ({
            Directory: /:$/.test(from) ? `${from}\\` : from,
            Mode: 'd-----',
            LastWriteTime: when(changed),
            LastWriteTimeString: short(changed),
            Length: '',
            Name: name,
            FullName: `${from}\\${name}`,
          }))),
      ...(has('Directory')
        ? []
        : files.flatMap(oneByOne).map(({ name, gb, changed }) => ({
            Directory: /:$/.test(from) ? `${from}\\` : from,
            Mode: '-a----',
            LastWriteTime: when(changed),
            LastWriteTimeString: short(changed),
            Length: String(Math.round(gb * 1024 ** 3)),
            Name: name,
            FullName: `${from}\\${name}`,
          }))),
    ])
    .filter(({ Name }) => wanted.test(Name));
  const pipes = /\|\s*(select|sort)/i.test(line);
  const items = pipes ? entries : entries.slice(0, ENOUGH);
  const { lost = '' } = world;
  // A long list only counts as a search when all of it was on screen.
  const whole = !!filter || items.length === entries.length;
  const looked = whole && has('Recurse') && !has('File') && lost && wanted.test(last(lost));
  const root = Object.values(place.machine.shares ?? {}).some((each) => isAt(each, place.path));
  const hits = entries.filter((each) => each.Name === last(lost)).map((each) => each.Directory);
  const home = shown + parent(lost).slice(place.path.length);
  return {
    objects: {
      items: items as unknown as Record<string, string>[],
      groupBy: 'Directory',
      layout: [
        { head: 'Mode', width: 13 },
        { head: 'LastWriteTime', from: 'LastWriteTimeString', width: 22, right: true },
        { head: 'Length', width: 13, right: true },
        'Name',
      ],
      list: ['Name', 'Length', 'LastWriteTime'],
    },
    observed: [
      { topic: 'folder.listed', on: place.key, path: place.path, items: entries.length },
      ...(root && place.key !== on ? [{ topic: 'share.opened', on, ok: true }] : []),
      ...(looked && root
        ? search({
            topic: 'folder.searched',
            on: place.key,
            copies: hits.length,
            // One copy, in its own place, is what everybody wants.
            where:
              hits.length === 0
                ? 'nowhere'
                : hits.some((each) => each !== home)
                  ? 'elsewhere'
                  : 'home',
          })
        : []),
    ],
    ...(entries.length === 0
      ? { note: 'No output means it found nothing.' }
      : entries.length > items.length && {
          note: `That’s the first ${ENOUGH} of ${entries.length.toLocaleString('en-CA')}. A real console prints them all. Add | Sort-Object LastWriteTime | Select-Object -Last 5 for the newest.`,
        }),
  };
}

/** A search says where something is only if that's on screen: as a path, or above the usual table. */
const search = (saw: Observation): Seen[] =>
  saw.copies === 0
    ? [saw]
    : [['FullName'], ['Directory'], ['Mode', 'LastWriteTimeString', 'Length', 'Name']].map(
        (columns) => ({ saw, in: columns }),
      );

/** The list leaves out the seconds, and lines the times up. */
const short = (time: string) => {
  const [day = '', clock = '', half = ''] = when(time).split(' ');
  return `${day}  ${`${clock.slice(0, -3)} ${half}`.padStart(8)}`;
};

/** A folder and everything under it, each with the path that leads there. */
function deep(world: World, place: Place, shown: string): (Inside & { from: string })[] {
  const here = inside(world, place);
  if (!here) return [];
  return [
    { from: shown, ...here },
    ...here.folders.flatMap(({ name }) =>
      deep(world, { ...place, path: `${place.path}\\${name}` }, `${shown}\\${name}`),
    ),
  ];
}

const wildcard = (typed: string) =>
  new RegExp(
    `^${typed
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.')}$`,
    'i',
  );

/** A run of files, one for each day between the oldest and the newest. */
function oneByOne({ name, gb, changed, oldest, count = 1 }: FileSet) {
  const end = Date.parse(`${changed.slice(0, 10)}T00:00Z`);
  const start = Date.parse(`${(oldest ?? changed).slice(0, 10)}T00:00Z`);
  return Array.from({ length: count }, (_, i) => {
    const time = count === 1 ? end : start + ((end - start) * i) / (count - 1);
    const day = new Date(time).toISOString().slice(0, 10);
    return {
      name: name.replace('{date}', day.slice(2).replace(/-/g, '')).replace('{n}', String(i + 1)),
      gb: gb / count,
      changed: `${day}T${changed.slice(11) || '23:59:00'}`,
    };
  });
}

/** Robocopy takes a folder, where to put it, and options that start with a slash. */
function copy({ world, on, words }: Call): Output {
  const options = words.filter((word) => /^\/[a-z]/i.test(word)).map((word) => word.toLowerCase());
  const [source = '', target = '', ...rest] = words.filter((word) => !/^\/[a-z]/i.test(word));
  if (!source || !target) {
    return { text: '', note: 'It needs two folders: where to copy from, and where to copy to.' };
  }
  const from = follow(world, on, source);
  const to = follow(world, on, target);
  const isFolder = (at: typeof from) => !!at && at !== 'no server' && !!inside(world, at);
  if (rest.length > 0 && !isFolder(from)) {
    return { text: '', note: `It stops with an error, and nothing was copied. ${spaced(source)}` };
  }
  const silent = 'nothing was copied, and nothing was removed here';
  if (from === 'no server' || to === 'no server') {
    return {
      text: '',
      note: `It stops with an error: the network path was not found. ${from === 'no server' ? source : target} doesn’t answer, so ${silent}.`,
    };
  }
  const every =
    from && allFolders(world, from.machine).filter((each) => within(each.path, from.path));
  if (!from || !to || !every?.length) {
    return {
      text: '',
      note: `It stops with an error: it can’t find ${from && every?.length ? target : source}. So ${silent}.`,
    };
  }
  const deeper = options.some((each) => ['/e', '/s', '/mir'].includes(each));
  const moves = options.some((each) => ['/mov', '/move'].includes(each));
  const age = Number(options.find((each) => each.startsWith('/minage:'))?.slice(8) ?? 0);
  const taken = every
    .filter((each) => deeper || isAt(each.path, from.path))
    .map((each) => {
      const [old, recent] = age ? byAge(each.files, world.now, age) : [each.files, []];
      return { path: each.path, asOf: each.asOf, old, recent };
    });
  const count = taken.reduce(
    (sum, { old }) => sum + old.reduce((files, each) => files + (each.count ?? 1), 0),
    0,
  );
  if (count === 0) {
    return {
      text: '',
      note: age
        ? `Nothing in there is more than ${age} days old, so there was nothing to copy.`
        : 'It copies only the files directly in that folder, and there are none. /E takes the folders inside it too.',
    };
  }
  const many = `${count.toLocaleString('en-CA')} ${count === 1 ? 'file' : 'files'}`;
  return {
    text: '',
    note: moves
      ? `It prints a long report. ${many} copied, and each one removed from here once its copy was finished.`
      : `It prints a long report. ${many} copied. The ones it copied from are still where they were.`,
    change: (draft) => {
      const target = draft.machines?.[to.key];
      const source = draft.machines?.[from.key];
      if (!target || !source) return;
      for (const { path, asOf, old, recent } of taken) {
        addFiles(target, {
          path: `${to.path}${path.slice(from.path.length)}`,
          files: structuredClone(old),
          since: draft.now,
          ...(asOf && { asOf }),
        });
        const left = source.folders?.find((each) => isAt(each.path, path));
        if (moves && left) left.files = structuredClone(recent);
      }
      if (options.includes('/move')) {
        source.folders =
          source.folders?.filter(
            (each) => !within(each.path, from.path) || each.files.length > 0,
          ) ?? [];
      }
    },
  };
}

function move({ world, on, line, get }: Call): Output {
  const source = get('Path') ?? '';
  const target = get('Destination') ?? '';
  const from = follow(world, on, source);
  if (!from || from === 'no server' || !inside(world, from)) {
    return notThere('Move-Item', source, line);
  }
  const to = follow(world, on, target);
  if (!to || to === 'no server' || to.key !== from.key || to.path[0] !== from.path[0]) {
    return {
      text: '',
      note: 'Move-Item moves a folder only within one drive. To take it anywhere else, copy it first with robocopy.',
    };
  }
  // Into a folder that's there, or to a new name if it isn't.
  const lands = inside(world, to) ? `${to.path}\\${last(from.path)}` : to.path;
  if (inside(world, { ...to, path: lands })) {
    return {
      text: '',
      note: `It stops with an error: there’s a ${last(lands)} there already. Nothing has moved.`,
    };
  }
  const shared = (path: string) =>
    Object.values(from.machine.shares ?? {}).some((each) => within(path, each));
  return {
    text: '',
    change: (draft) => moveTo(draft, from.key, from.path, lands),
    ...(shared(lands) &&
      !shared(from.path) && {
        note: 'A folder that’s moved on the same drive can keep the permissions of the place it came from. One that’s copied in takes on those of its new place.',
      }),
  };
}
