import type { Command } from '../command';
import { psError } from '../powershell/errors';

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

/** Reading files. So far the only one that matters is a PC's own address list. */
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
];
