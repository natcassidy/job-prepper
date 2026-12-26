import type { Command } from '../command';
import { eventsOn } from '../events';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';

/** The event logs, where Windows and its services write down what happened. */
export const commands: Command[] = [
  {
    name: 'Get-WinEvent',
    summary: 'Read a log, newest first. Programs write in Application, Windows itself in System',
    example: 'Get-WinEvent -LogName Application -MaxEvents 5 | Format-List TimeCreated, Message',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.diagnostics/get-winevent',
    params: [
      { name: 'LogName', position: 0, values: ['Application', 'Security', 'System'] },
      { name: 'ProviderName' },
      { name: 'MaxEvents' },
      { name: 'FilterHashtable' },
    ],
    errorId: 'Microsoft.PowerShell.Commands.GetWinEventCommand',
    run: ({ world, on, line, get, all }) => {
      const table = hashtable(get('FilterHashtable') ?? '');
      const log = get('LogName') ? all('LogName').join(',') : table.logname;
      const from = get('ProviderName') ? all('ProviderName').join(',') : table.providername;
      if (!log && !from) {
        return {
          text: '',
          note: 'Say which log, with -LogName and Application or System, or who wrote it, with -ProviderName.',
        };
      }
      const wanted = (value: string, asked: string | undefined) =>
        !asked || asked.toLowerCase().split(',').includes(value.toLowerCase());
      const found = eventsOn(world, on)
        .filter(
          (each) =>
            wanted(each.log, log) &&
            wanted(each.from, from) &&
            (!table.id || table.id.split(',').includes(String(each.id))),
        )
        .slice(0, Number(get('MaxEvents') ?? 100));
      if (found.length === 0) {
        return {
          text: psError({
            from: 'Get-WinEvent',
            message: 'No events were found that match the specified selection criteria.',
            line,
            about: 'ObjectNotFound: (:) [Get-WinEvent], Exception',
            id: 'NoMatchingEventsFound,Microsoft.PowerShell.Commands.GetWinEventCommand',
          }),
          note: 'A real log is much longer. This console keeps only a few programs’ events.',
        };
      }
      return {
        objects: {
          groupBy: 'ProviderName',
          items: found.map((each) => ({
            TimeCreated: when(each.at),
            ProviderName: each.from,
            Id: String(each.id),
            LevelDisplayName: each.level,
            Message: each.message,
          })),
          layout: ['TimeCreated', { head: 'Id', width: 8 }, 'LevelDisplayName', 'Message'],
          list: ['TimeCreated', 'ProviderName', 'Id', 'Message'],
        },
        observed: found.flatMap(({ seen, text }) =>
          seen ? [{ saw: seen, in: ['Message'], ...(text && { text }) }] : [],
        ),
        ...(log && {
          note: 'A real log is much longer. This console keeps only a few programs’ events.',
        }),
      };
    },
  },
];

/** The names and values in @{LogName='Security'; Id=4740}, in lower case. */
function hashtable(typed: string): Record<string, string | undefined> {
  const pairs = [...typed.matchAll(/([A-Za-z]+)\s*=\s*([^;}]+)/g)];
  return Object.fromEntries(
    pairs.map(([, name = '', value = '']) => [
      name.toLowerCase(),
      value
        .split(',')
        .map((each) => each.trim().replace(/^['"]|['"]$/g, ''))
        .join(','),
    ]),
  );
}
