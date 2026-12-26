import type { Machine } from '../../engine/contract';
import type { Command } from '../command';
import { when } from '../powershell/format';
import { free, isAt, overLimit, room, sizeOf } from '../storage';

const modules = 'https://learn.microsoft.com/powershell/module';
const GB = 1024 ** 3;

const lettered = (machine: Machine, wanted?: string) =>
  Object.keys(machine.drives ?? {}).filter(
    (letter) => !wanted || letter === wanted.slice(0, 1).toUpperCase(),
  );

/** How much room a computer has, and the limits and jobs that have to do with it. */
export const commands: Command[] = [
  {
    name: 'Get-Volume',
    summary: 'See how big each drive is, and how much room is left',
    example: 'Get-Volume -DriveLetter C',
    source: `${modules}/storage/get-volume`,
    on: (machine) => !!machine.drives,
    params: [{ name: 'DriveLetter', position: 0 }],
    errorId: 'Get-Volume',
    run: ({ on, machine, get }) => {
      const found = lettered(machine, get('DriveLetter'));
      if (found.length === 0) {
        return { text: '', note: `This computer has only ${lettered(machine).join(' and ')}.` };
      }
      return {
        objects: {
          items: found.map((letter) => ({
            DriveLetter: letter,
            FriendlyName: '',
            FileSystemType: 'NTFS',
            DriveType: 'Fixed',
            HealthStatus: 'Healthy',
            OperationalStatus: 'OK',
            // Bytes, as Format-List prints them. Only the usual table rounds them.
            SizeRemaining: bytes(free(machine, letter)),
            Size: bytes(machine.drives?.[letter]?.size ?? 0),
            left: size(free(machine, letter)),
            whole: size(machine.drives?.[letter]?.size ?? 0),
          })),
          layout: [
            ...['DriveLetter', 'FriendlyName', 'FileSystemType', 'DriveType', 'HealthStatus'],
            'OperationalStatus',
            { head: 'SizeRemaining', from: 'left', right: true },
            { head: 'Size', from: 'whole', width: 9, right: true },
          ],
        },
        observed: found.map((letter) => ({
          saw: { topic: 'drive.read', on, letter, room: room(machine, letter) },
          in: ['SizeRemaining'],
        })),
      };
    },
  },
  {
    name: 'Get-PSDrive',
    aliases: ['gdr'],
    summary: 'See how much of each drive is used, and how much is free',
    example: 'Get-PSDrive C',
    source: `${modules}/microsoft.powershell.management/get-psdrive`,
    on: (machine) => !!machine.drives,
    params: [{ name: 'Name', position: 0 }, { name: 'PSProvider' }],
    errorId: 'Microsoft.PowerShell.Commands.GetPSDriveCommand',
    run: ({ on, machine, get }) => {
      const found = lettered(machine, get('Name'));
      if (found.length === 0) {
        return { text: '', note: `This computer has only ${lettered(machine).join(' and ')}.` };
      }
      return {
        objects: {
          items: found.map((letter) => {
            const left = free(machine, letter);
            return {
              Name: letter,
              'Used (GB)': ((machine.drives?.[letter]?.size ?? 0) - left).toFixed(2),
              'Free (GB)': left.toFixed(2),
              Provider: 'FileSystem',
              Root: `${letter}:\\`,
            };
          }),
          layout: [
            { head: 'Name', width: 10 },
            { head: 'Used (GB)', width: 13, right: true },
            { head: 'Free (GB)', width: 13, right: true },
            { head: 'Provider', width: 13 },
            'Root',
          ],
        },
        observed: found.map((letter) => ({
          saw: { topic: 'drive.read', on, letter, room: room(machine, letter) },
          in: ['Free (GB)'],
        })),
        ...(!get('Name') && {
          note: 'A real computer lists its registry, its certificates and more. This console leaves them out.',
        }),
      };
    },
  },
  {
    name: 'Get-FsrmQuota',
    summary: 'See the limits set on folders, and how full each one is',
    example: 'Get-FsrmQuota | Format-Table Path, Size, Usage',
    source: `${modules}/fileserverresourcemanager/get-fsrmquota`,
    on: (machine) => !!machine.limits,
    params: [{ name: 'Path', position: 0 }],
    errorId: 'Get-FsrmQuota',
    run: ({ on, machine, get }) => {
      const wanted = get('Path');
      const found = Object.entries(machine.limits ?? {}).filter(
        ([path]) => !wanted || isAt(path, wanted),
      );
      if (found.length === 0) return { text: '', note: 'No limit is set on that folder.' };
      return {
        objects: {
          items: found.map(([path, most]) => {
            const used = sizeOf(machine.folders ?? [], path);
            return {
              Description: '',
              Disabled: 'False',
              MatchesTemplate: 'False',
              Path: path,
              PeakUsage: String(Math.round(used * GB)),
              Size: String(most * GB),
              SoftLimit: 'False',
              Template: '',
              Usage: String(Math.round(used * GB)),
            };
          }),
        },
        observed: overLimit(on, machine, wanted).map((saw) => ({ saw, in: ['Size', 'Usage'] })),
        note: 'Sizes are in bytes. 1 GB is 1,073,741,824 of them.',
      };
    },
  },
  {
    name: 'Set-FsrmQuota',
    summary: 'Change the most that a folder may hold',
    example: 'Set-FsrmQuota -Path C:\\Shares\\Photos -Size 50GB',
    source: `${modules}/fileserverresourcemanager/set-fsrmquota`,
    on: (machine) => !!machine.limits,
    params: [{ name: 'Path', position: 0 }, { name: 'Size' }],
    errorId: 'Set-FsrmQuota',
    run: ({ on, machine, get }) => {
      const path = Object.keys(machine.limits ?? {}).find((each) => isAt(each, get('Path') ?? ''));
      const [, amount = '', unit = ''] = /^(\d+)(gb|tb)?$/i.exec(get('Size') ?? '') ?? [];
      const to = { gb: Number(amount), tb: Number(amount) * 1024 }[unit.toLowerCase()];
      if (!path) return { text: '', note: 'No limit is set on that folder.' };
      if (!to) return { text: '', note: 'Say how much, with -Size and a unit: -Size 50GB.' };
      return {
        text: '',
        change: (draft) => {
          const limits = draft.machines?.[on]?.limits;
          if (limits) limits[path] = to;
        },
      };
    },
  },
  {
    name: 'Get-ScheduledTask',
    summary: 'See the jobs Windows runs at set times, and whether each one is switched on',
    example: 'Get-ScheduledTask | Format-Table TaskName, State',
    source: `${modules}/scheduledtasks/get-scheduledtask`,
    on: (machine) => !!machine.tasks,
    params: [{ name: 'TaskName', position: 0 }],
    errorId: 'Get-ScheduledTask',
    run: ({ on, machine, get }) => {
      const wanted = get('TaskName')?.toLowerCase();
      const found = Object.entries(machine.tasks ?? {}).filter(
        ([name]) => !wanted || name.toLowerCase() === wanted,
      );
      return {
        objects: {
          items: found.map(([name, task]) => ({
            TaskPath: '\\',
            TaskName: name,
            State: task.on ? 'Ready' : 'Disabled',
          })),
          layout: [{ head: 'TaskPath', width: 12 }, { head: 'TaskName', width: 20 }, 'State'],
        },
        observed: found.map(([name, task]) => ({
          saw: { topic: 'task.read', on, task: name, ready: task.on },
          in: ['State'],
        })),
        note:
          found.length === 0
            ? 'There’s no job with that name.'
            : 'Windows has many jobs of its own. This console shows only the ones the team added.',
      };
    },
  },
  {
    name: 'Get-ScheduledTaskInfo',
    summary: 'See when a scheduled job last ran',
    example: 'Get-ScheduledTaskInfo "Nightly backup"',
    source: `${modules}/scheduledtasks/get-scheduledtaskinfo`,
    on: (machine) => !!machine.tasks,
    params: [{ name: 'TaskName', position: 0 }],
    errorId: 'Get-ScheduledTaskInfo',
    run: ({ on, machine, get }) => {
      const [name, task] =
        Object.entries(machine.tasks ?? {}).find(
          ([each]) => each.toLowerCase() === get('TaskName')?.toLowerCase(),
        ) ?? [];
      if (!name || !task) return { text: '', note: 'There’s no job with that name.' };
      return {
        objects: {
          items: [{ TaskName: name, TaskPath: '\\', LastRunTime: when(task.ran) }],
        },
        observed: [
          {
            saw: { topic: 'task.ran', on, task: name, day: task.ran.slice(0, 10) },
            in: ['LastRunTime'],
          },
        ],
        note: 'The real command shows more, such as when it runs next.',
      };
    },
  },
  ...(['Enable-ScheduledTask', 'Disable-ScheduledTask'] as const).map((command): Command => {
    const on = command === 'Enable-ScheduledTask';
    return {
      name: command,
      summary: `Switch a scheduled job ${on ? 'back on' : 'off'}`,
      example: `${command} -TaskName "Nightly backup"`,
      source: `${modules}/scheduledtasks/${command.toLowerCase()}`,
      on: (machine) => !!machine.tasks,
      params: [{ name: 'TaskName', position: 0 }],
      errorId: command,
      run: ({ on: key, machine, get }) => {
        const name = Object.keys(machine.tasks ?? {}).find(
          (each) => each.toLowerCase() === get('TaskName')?.toLowerCase(),
        );
        if (!get('TaskName'))
          return { text: '', note: 'Say which job. Get-ScheduledTask lists them.' };
        if (!name) return { text: '', note: 'There’s no job with that name.' };
        return {
          text: '',
          note: `It’s switched ${on ? 'on' : 'off'} now.`,
          change: (draft) => {
            const task = draft.machines?.[key]?.tasks?.[name];
            if (task) task.on = on;
          },
        };
      },
    };
  }),
];

const bytes = (gb: number) => String(Math.round(gb * GB));

/** Sizes as Get-Volume writes them. */
function size(gb: number): string {
  if (gb === 0) return '0 B';
  const [value, unit] = gb >= 1024 ? [gb / 1024, 'TB'] : gb >= 1 ? [gb, 'GB'] : [gb * 1024, 'MB'];
  return `${Math.round(Number(value) * 100) / 100} ${unit}`;
}
