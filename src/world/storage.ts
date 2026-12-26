import type { FileSet, Folder, Machine, Observation, World } from '../engine/contract';
import { isInside } from './vpn';

/**
 * Drives, folders and the copies kept of them. How much room is left, why a file can't be saved and
 * which copies have a folder in them are all worked out here, so a list, a log and a console can't
 * disagree. Sizes are in GB.
 */

const lower = (path: string) => path.toLowerCase().replace(/\\+$/, '');

/** True for a folder, and for everything inside it. */
export function within(path: string, folder: string): boolean {
  return lower(path) === lower(folder) || lower(path).startsWith(`${lower(folder)}\\`);
}

export const isAt = (path: string, folder: string) => lower(path) === lower(folder);
export const last = (path: string) => path.slice(path.lastIndexOf('\\') + 1);
export const parent = (path: string) => path.slice(0, path.lastIndexOf('\\'));
export const dayOf = (time: string) => time.slice(0, 10);

const total = (files: FileSet[]) => files.reduce((sum, { gb }) => sum + gb, 0);

/** What a folder holds, with everything in it. */
export function sizeOf(folders: Folder[], path: string): number {
  return folders.filter((each) => within(each.path, path)).reduce((n, f) => n + total(f.files), 0);
}

/** What's left on a drive. */
export function free(machine: Machine, letter: string): number {
  const drive = machine.drives?.[letter];
  if (!drive) return 0;
  const used = drive.other + sizeOf(machine.folders ?? [], `${letter}:`);
  return Math.max(0, Math.round((drive.size - used) * 100) / 100);
}

/** How a drive is doing, in a word. Below a tenth free, somebody should have been told. */
export function room(machine: Machine, letter: string): 'none' | 'little' | 'plenty' {
  const left = free(machine, letter);
  return left < 0.1
    ? 'none'
    : left < (machine.drives?.[letter]?.size ?? 0) / 10
      ? 'little'
      : 'plenty';
}

/** What a list of folder limits shows: each one, and whether any of them has been reached. */
export function overLimit(on: string, machine: Machine, only?: string): Observation[] {
  const all = Object.entries(machine.limits ?? {})
    .filter(([path]) => !only || isAt(path, only))
    .map(([path, most]) => ({ path, full: sizeOf(machine.folders ?? [], path) > most - 0.01 }));
  return [
    ...all.map(({ path, full }) => ({ topic: 'limit.read', on, path, full })),
    ...(only ? [] : [{ topic: 'limits.read', on, reached: all.some(({ full }) => full) }]),
  ];
}

/**
 * Why Windows won't save a file. Nothing means it will. A folder at its limit gives the same error
 * as a drive that's full, 112: “There is not enough space on the disk.”
 * https://learn.microsoft.com/en-us/windows/win32/fileio/user-level-administration-of-disk-quotas
 */
export function noRoom(machine: Machine, path: string, mb: number): 'drive' | 'folder' | undefined {
  const gb = mb / 1024;
  if (free(machine, path.slice(0, 1).toUpperCase()) < gb) return 'drive';
  const over = Object.entries(machine.limits ?? {}).some(
    ([limited, most]) =>
      within(path, limited) && sizeOf(machine.folders ?? [], limited) + gb > most,
  );
  return over ? 'folder' : undefined;
}

/** The folders that were in one place at one time, which is what a copy made then has in it. */
export function foldersAt(machine: Machine, inside: string, at: string): Folder[] {
  const there = ({ path, since = '' }: Folder) => within(path, inside) && since <= at;
  return [
    ...(machine.folders ?? []).filter(there),
    ...(machine.went ?? []).filter((each) => there(each) && at < each.until),
  ].map(({ path, files }) => ({ path, files, asOf: at }));
}

/** What the nightly backup of a web server copies, in GB. */
export const siteSize = (machine: Machine) =>
  sizeOf(machine.folders ?? [], parent(machine.handIn?.folder ?? ''));

/** Every folder on a computer, with the backups it holds opened up. */
export function allFolders(world: World, machine: Machine): Folder[] {
  const backups = Object.entries(machine.nightly ?? {}).flatMap(([key, nights]) => {
    const source = world.machines?.[key];
    const root = machine.shares?.backups;
    if (!source || !root) return [];
    return nights.flatMap((at) => {
      const night = `${root}\\${key}\\${dayOf(at)}`;
      const made = { path: night, files: [], since: at };
      return source.handIn
        ? [{ path: night, files: [{ name: 'learning.zip', gb: siteSize(source), changed: at }] }]
        : [
            made,
            ...Object.entries(source.shares ?? {}).flatMap(([share, shared]) =>
              foldersAt(source, shared, at).map((folder) => ({
                ...folder,
                path: `${night}\\${share}${folder.path.slice(shared.length)}`,
              })),
            ),
          ];
    });
  });
  return [...(machine.folders ?? []), ...backups];
}

export interface Place {
  key: string; // the computer it's on
  machine: Machine;
  path: string; // as that computer knows it
}

/** Where a typed path leads: a drive here, a drive that's really a shared folder, or \\server\share. */
export function follow(world: World, on: string, typed: string): Place | 'no server' | undefined {
  const here = world.machines?.[on];
  if (!here) return undefined;
  const path = typed.replace(/\//g, '\\').replace(/(?<=.)\\+$/, '');
  const mapped = here.maps?.[path.slice(0, 1).toUpperCase()];
  if (mapped && path[1] === ':') return follow(world, on, `${mapped}${path.slice(2)}`);
  if (/^[a-z]:/i.test(path)) {
    return here.drives?.[path.slice(0, 1).toUpperCase()]
      ? { key: on, machine: here, path }
      : undefined;
  }
  const [, server = '', share = '', rest = ''] = /^\\\\([^\\]+)\\([^\\]+)(.*)$/.exec(path) ?? [];
  const [key, machine] =
    Object.entries(world.machines ?? {}).find(
      ([, { host }]) => host.toLowerCase() === server.toLowerCase().replace(/\.centre\.test$/, ''),
    ) ?? [];
  if (!key || !machine || machine.off || !isInside(world, here)) return 'no server';
  const [, shared] =
    Object.entries(machine.shares ?? {}).find(
      ([name]) => name.toLowerCase() === share.toLowerCase(),
    ) ?? [];
  return shared ? { key, machine, path: `${shared}${rest}` } : undefined;
}

export interface Inside {
  folders: { name: string; changed: string }[];
  files: FileSet[];
}

/** What's in a folder, one level down. Nothing, if there's no such folder. */
export function inside(world: World, { machine, path }: Place): Inside | undefined {
  const all = allFolders(world, machine);
  const deeper = all.filter((each) => within(each.path, path));
  const root = /^[a-z]:$/i.test(path);
  const shared = Object.values(machine.shares ?? {}).some((each) => isAt(each, path));
  if (deeper.length === 0 && !root && !shared) return undefined;
  const names = [
    ...new Set(
      deeper
        .filter((each) => !isAt(each.path, path))
        .map((each) => each.path.slice(path.length + 1).split('\\')[0] ?? ''),
    ),
  ].sort((a, b) => a.localeCompare(b));
  return {
    folders: names.map((name) => ({ name, changed: newest(all, `${path}\\${name}`) })),
    files: all.filter((each) => isAt(each.path, path)).flatMap(({ files }) => files),
  };
}

/** When anything in a folder last changed. A night's backup has the time it was made. */
export function newest(folders: Folder[], path: string): string {
  const made = folders.find((each) => isAt(each.path, path) && each.files.length === 0)?.since;
  return (
    made ??
    folders
      .filter((each) => within(each.path, path))
      .flatMap(({ files }) => files.map(({ changed }) => changed))
      .sort()
      .at(-1) ??
    ''
  );
}

/** The newest copy of some shared folders that has one folder in it. */
export function copyOf(world: World, on: string, path: string, kept: 'snapshot' | 'backup') {
  const machine = world.machines?.[on];
  if (!machine) return undefined;
  const store = Object.values(world.machines ?? {}).find(({ nightly }) => nightly?.[on]);
  const times =
    kept === 'snapshot' ? machine.snapshots : store && !store.off && store.nightly?.[on];
  return (times || []).find((at) => foldersAt(machine, path, at).length > 0);
}

/** Puts a folder back as it was in a copy made at one time. It never goes over one that's there. */
export function putBack(draft: World, on: string, path: string, at: string) {
  const machine = draft.machines?.[on];
  if (!machine || machine.folders?.some((each) => within(each.path, path))) return;
  machine.folders = [
    ...(machine.folders ?? []),
    ...foldersAt(machine, path, at).map((each) => ({ ...each, since: draft.now })),
  ];
}

/** What had been saved in a folder that's back, and isn't in the copy it came from. */
export function missingFrom(machine: Machine, path: string): string[] {
  const before = machine.went?.findLast((each) => isAt(each.path, path));
  const now = machine.folders?.find((each) => isAt(each.path, path));
  if (!before || !now?.asOf) return [];
  return before.files
    .filter((file) => !now.files.some((each) => same(each, file)))
    .map(({ name }) => name);
}

const same = (a: FileSet, b: FileSet) => a.name === b.name && a.changed === b.changed;

/** Moves a folder to another place on its own computer, and remembers that it was there. */
export function moveTo(draft: World, on: string, from: string, to: string) {
  const machine = draft.machines?.[on];
  if (!machine) return;
  const { folders = [], went = [] } = machine;
  const goes = (each: Folder) => within(each.path, from);
  machine.went = [...went, ...folders.filter(goes).map((each) => ({ ...each, until: draft.now }))];
  machine.folders = folders.map((each) =>
    goes(each) ? { ...each, path: to + each.path.slice(from.length), since: draft.now } : each,
  );
}

const days = (time: string) => Date.parse(`${dayOf(time)}T00:00Z`) / 86_400_000;

/** Splits files by age: the ones older than so many days, and the rest. */
export function byAge(files: FileSet[], now: string, age: number): [FileSet[], FileSet[]] {
  const cut = days(now) - age;
  const day = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
  const old: FileSet[] = [];
  const recent: FileSet[] = [];
  for (const set of files) {
    const from = days(set.oldest ?? set.changed);
    const to = days(set.changed);
    if (to < cut) old.push(set);
    else if (from >= cut) recent.push(set);
    else {
      const part = (cut - from) / (to - from + 1);
      const count = Math.round((set.count ?? 1) * part);
      const gb = Math.round(set.gb * part * 10) / 10;
      old.push({ ...set, count, gb, changed: `${day(cut - 1)}T23:59:00` });
      recent.push({
        ...set,
        count: (set.count ?? 1) - count,
        gb: Math.round((set.gb - gb) * 10) / 10,
        oldest: `${day(cut)}T00:00:00`,
      });
    }
  }
  return [old, recent];
}

/**
 * Copies files into a folder, making the folder if it isn't there. One with the same name is written
 * over, as robocopy does. A run of files isn't: each day of it has a name of its own.
 */
export function addFiles(machine: Machine, { path, files, since, asOf }: Folder) {
  const there = machine.folders?.find((each) => isAt(each.path, path));
  const kept = { ...(since && { since }), ...(asOf && { asOf }) };
  if (!there) {
    machine.folders = [...(machine.folders ?? []), { path, files, ...kept }];
    return;
  }
  const names = files.filter(({ count }) => !count).map(({ name }) => name);
  there.files = [...there.files.filter(({ name }) => !names.includes(name)), ...files];
  if (asOf) there.asOf = asOf;
}

/** '164 GB', or '3.2 GB' when it's small enough for the rest to matter. */
export function inGB(gb: number): string {
  return `${gb >= 100 ? Math.round(gb) : Math.round(gb * 10) / 10} GB`;
}
