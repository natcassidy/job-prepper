import { describe, expect, it } from 'vitest';
import type { Ticket, World } from '../engine/contract';
import { need } from '../engine/need';
import { ticket as folder } from '../tickets/missing-folder';
import { ticket as uploads } from '../tickets/uploads-fail';
import { perform } from './perform';
import { byAge, copyOf, foldersAt, follow, free, missingFrom, noRoom, within } from './storage';

// SPOILERS: this breaks things in the ways the ninth and tenth tickets do.

function broken({ healthy, causes }: Ticket, cause?: string): World {
  const world = structuredClone(healthy);
  causes.find(({ id }) => id === cause)?.change(world);
  return world;
}

const typed = (world: World, on: string, command: string) =>
  perform(world, { do: 'run', on, command });

function text(world: World, on: string, command: string): string {
  const { show } = typed(world, on, command);
  return show.as === 'terminal' ? show.text : '';
}

const server = (world: World, key: string) => need(world.machines?.[key], key);

describe('running out of room', () => {
  const welding = 'C:\\inetpub\\learning\\uploads\\welding';
  const firstAid = 'C:\\inetpub\\learning\\uploads\\first-aid';

  it.each([
    [undefined, undefined, undefined],
    ['old-logs', 'drive', 'drive'],
    ['course-limit', 'folder', undefined],
    ['backup-here', 'drive', 'drive'],
  ])('%s: Welding is stopped by the %s, and First Aid by the %s', (cause, one, other) => {
    const lms = server(broken(uploads, cause), 'lms01');
    expect(noRoom(lms, welding, 3)).toBe(one);
    expect(noRoom(lms, firstAid, 3)).toBe(other);
  });

  it('shows the same amount free in every place that says it', () => {
    const world = broken(uploads);
    const left = free(server(world, 'lms01'), 'C');
    expect(text(world, 'lms01', 'Get-PSDrive -PSProvider FileSystem')).toContain(left.toFixed(2));
    expect(text(world, 'lms01', 'Get-Volume')).toContain(`${left} GB`);
  });

  it('says how full a drive is in its usual table, and not when the column is left out', () => {
    const world = broken(uploads, 'old-logs');
    const reads = (command: string) => typed(world, 'lms01', command).observed;
    const full = [{ topic: 'drive.read', on: 'lms01', letter: 'C', room: 'none' }];
    expect(reads('Get-Volume')).toEqual(full);
    expect(reads('Get-Volume | Select-Object DriveLetter, SizeRemaining')).toEqual(full);
    expect(reads('Get-Volume | Select-Object DriveLetter, Size')).toEqual([]);
  });

  it('splits a run of daily files by age, and loses none of them', () => {
    const files = [
      { name: 'u_ex{date}.log', gb: 100, count: 1000, oldest: '2024-01-01', changed: '2026-09-26' },
    ];
    const [old, recent] = byAge(files, '2026-09-27T08:00', 90);
    expect((old[0]?.count ?? 0) + (recent[0]?.count ?? 0)).toBe(1000);
    expect((old[0]?.gb ?? 0) + (recent[0]?.gb ?? 0)).toBeCloseTo(100);
    expect(recent[0]?.count).toBe(90);
  });

  it('copies nothing to a server that’s off, and leaves the files where they are', () => {
    const world = broken(uploads, 'backup-here');
    const before = free(server(world, 'lms01'), 'C');
    const { world: after, note } = typed(
      world,
      'lms01',
      'robocopy C:\\Backup\\lms01 \\\\nas01\\backups\\lms01 /E /MOVE',
    );
    expect(free(server(after, 'lms01'), 'C')).toBe(before);
    expect(note).toMatch(/doesn’t answer|didn’t answer/);
  });
});

describe('where a path leads', () => {
  const world = broken(folder);

  it('follows a mapped drive and a share to the same folder', () => {
    const mapped = follow(world, 'caller', 'S:\\First Aid');
    const shared = follow(world, 'caller', '\\\\files01.centre.test\\courses\\First Aid\\');
    expect(mapped).toMatchObject({ key: 'files01', path: 'D:\\Courses\\First Aid' });
    expect(shared).toMatchObject({ key: 'files01', path: 'D:\\Courses\\First Aid' });
  });

  it('knows a folder from one whose name only starts the same', () => {
    expect(within('D:\\Courses\\First Aid 2', 'D:\\Courses\\First Aid')).toBe(false);
    expect(within('d:\\courses\\first aid\\week 1', 'D:\\Courses\\First Aid')).toBe(true);
  });
});

describe('copies', () => {
  const lost = 'D:\\Courses\\First Aid';

  it.each([
    ['deleted-today', '2027-09-14T07:00', '2027-09-14T01:00'],
    ['moved', '2027-10-05T12:00', '2027-10-05T01:00'],
    ['deleted-earlier', undefined, '2027-10-27T01:00'],
  ])('%s: the newest snapshot is from %s, and the newest backup from %s', (cause, snap, backup) => {
    const world = broken(folder, cause);
    expect(copyOf(world, 'files01', lost, 'snapshot')).toBe(snap);
    expect(copyOf(world, 'files01', lost, 'backup')).toBe(backup);
  });

  it('have what was in the folder then, and not what was saved after', () => {
    const files01 = server(broken(folder, 'deleted-earlier'), 'files01');
    const scenarios = (at: string) =>
      foldersAt(files01, lost, at)[0]?.files.find(({ name }) => name === 'Scenarios.docx')?.changed;
    expect(scenarios('2027-10-27T01:00')).toBe('2027-08-30T10:15:00');
    expect(scenarios('2027-10-28T23:00')).toBe('2027-10-28T14:55:00');
    expect(scenarios('2027-10-29T16:00')).toBeUndefined();
  });

  it('go to a separate folder, and nothing on the share changes', () => {
    const world = broken(folder, 'deleted-today');
    const restored = perform(world, {
      ...{ do: 'set', thing: 'files01/copies', control: 'snapshot', to: 'D:\\Restored' },
    }).world;
    expect(text(restored, 'files01', 'Test-Path "D:\\Restored\\First Aid"')).toBe('True');
    expect(text(restored, 'files01', 'Test-Path "D:\\Courses\\First Aid"')).toBe('False');
    expect(text(restored, 'caller', 'Test-Path "S:\\First Aid"')).toBe('False');
  });
});

describe('a folder that’s back', () => {
  const lost = 'D:\\Courses\\First Aid';
  const backup = '\\\\nas01\\backups\\files01\\2027-10-27\\Courses\\First Aid';
  const open = (world: World) => perform(world, { do: 'look', at: 'caller/open folder' }).observed;

  it('surprises whoever saved something after the copy was made, unless they were told', () => {
    const world = broken(folder, 'deleted-earlier');
    const back = typed(world, 'files01', `robocopy "${backup}" "${lost}" /E`).world;
    expect(missingFrom(server(back, 'files01'), lost)).toEqual(['Scenarios.docx']);
    expect(open(back)).toMatchObject([{ ok: true, surprised: true }]);
    const told = perform(back, {
      ...{ do: 'set', thing: 'caller/told', control: 'copy', to: 'how old it is' },
    }).world;
    expect(open(told)).toMatchObject([{ ok: true, surprised: false }]);
  });

  it('surprises nobody when nothing was saved after the copy', () => {
    const world = broken(folder, 'deleted-today');
    const night = backup.replace('2027-10-27', '2027-09-14');
    const back = typed(world, 'files01', `robocopy "${night}" "${lost}" /E`).world;
    expect(open(back)).toMatchObject([{ ok: true, surprised: false }]);
  });

  it('has one of each file, however often it’s copied', () => {
    const world = broken(folder, 'deleted-earlier');
    const once = typed(world, 'files01', `robocopy "${backup}" "${lost}" /E`).world;
    const twice = typed(once, 'files01', `robocopy "${backup}" "${lost}" /E`).world;
    const names = twice.machines?.files01?.folders?.find(({ path }) => path === lost)?.files;
    expect(names?.map(({ name }) => name).sort()).toEqual([
      ...['Assessment.xlsx', 'Handout.pdf', 'Lesson plan.docx', 'Scenarios.docx'],
    ]);
  });

  it('says what a move does to its permissions, when it wasn’t shared before', () => {
    const world = broken(folder, 'deleted-today');
    const out = perform(world, {
      ...{ do: 'set', thing: 'files01/copies', control: 'snapshot', to: 'D:\\Restored' },
    }).world;
    const moved = typed(out, 'files01', 'Move-Item "D:\\Restored\\First Aid" "D:\\Courses"');
    expect(moved.changed).toBe(true);
    expect(moved.note).toContain('permissions');
  });
});

describe('a search', () => {
  const world = broken(folder, 'moved');
  const found = (command: string, on = 'files01') =>
    typed(world, on, command).observed.find(({ topic }) => topic === 'folder.searched')?.where;

  it.each([
    'dir D:\\Courses -Recurse',
    'dir D:\\Courses -Recurse -Filter *First*',
    'dir D:\\Courses -Recurse -Filter "First Aid" | Select-Object FullName',
  ])('counts when it says where things are: %s', (command) => {
    expect(found(command)).toBe('elsewhere');
  });

  it.each([
    'dir D:\\Courses',
    'dir D:\\Courses -Recurse -File',
    'dir "D:\\Courses\\Fire Safety" -Recurse',
    'dir D:\\Courses -Recurse -Filter "First Aid" | Select-Object Name',
  ])('doesn’t when it leaves out where, or most of the drive: %s', (command) => {
    expect(found(command)).toBeUndefined();
  });

  it('opens the shared drive when it’s typed on a laptop', () => {
    expect(typed(world, 'caller', 'dir S:\\').observed).toContainEqual({
      ...{ topic: 'share.opened', on: 'caller', ok: true },
    });
  });
});

describe('PowerShell', () => {
  it('sorts by a date that has seconds, and takes the last few', () => {
    const world = broken(folder);
    const shown = text(
      world,
      'files01',
      'Get-ChildItem D:\\Courses | Sort-Object LastWriteTime | Select-Object -Last 1',
    );
    expect(shown).toContain('First Aid');
    expect(shown).not.toContain('Welding');
  });

  it.each([
    'Get-ChildItem First Aid',
    'dir D:\\Courses\\First Aid',
    'robocopy D:\\Restored\\First Aid D:\\Courses\\First Aid /E',
  ])('says what a space without quotes does: %s', (command) => {
    const { note, changed } = typed(broken(folder), 'files01', command);
    expect(note).toContain('needs quotes');
    expect(changed).toBe(false);
  });

  it('dates each night’s backup by when it was made', () => {
    const shown = text(
      broken(folder, 'deleted-earlier'),
      'files01',
      'dir \\\\nas01\\backups\\files01',
    );
    expect(shown).toMatch(/2027-10-27 +1:00 AM +2027-10-27/);
  });

  it('asks before it deletes a folder with things in it', () => {
    const world = broken(folder);
    const { changed, note } = typed(world, 'files01', 'Remove-Item "D:\\Courses\\Welding"');
    expect(changed).toBe(false);
    expect(note).toContain('-Recurse');
  });
});
