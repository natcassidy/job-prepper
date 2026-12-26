import type { Command } from '../command';
import { commandsOn } from '../console';

/** Ours, not PowerShell's: the real help is thousands of pages. */
export const commands: Command[] = [
  {
    name: 'help',
    aliases: ['Get-Help', 'man', 'Get-Command', 'gcm'],
    summary: 'List the commands that work here, or see an example of one',
    example: 'help Resolve-DnsName',
    source: 'https://learn.microsoft.com/powershell/module/microsoft.powershell.core/get-help',
    run: ({ world, on, machine, words }) => {
      const here = commandsOn(world, on);
      const [topic] = words;
      if (topic) {
        const found = here.find((command) =>
          [command.name, ...(command.aliases ?? [])].some(
            (name) => name.toLowerCase() === topic.toLowerCase(),
          ),
        );
        if (!found)
          return {
            text: '',
            note: `There’s no ${topic} on ${machine.label}. Type help for the list.`,
          };
        // Only the places it always has. A computer's own folders are for the learner to look through.
        const paths = Array.isArray(found.paths) ? found.paths : [];
        return {
          text: [
            ...['', found.name, `    ${found.summary}.`, '', `    ${found.example}`, ''],
            ...(paths.length ? ['Places it knows', ...paths.map((path) => `    ${path}`), ''] : []),
          ].join('\n'),
        };
      }
      const wide = Math.max(...here.map((command) => command.name.length));
      return {
        text: ['', ...here.map(({ name, summary }) => `${name.padEnd(wide)}  ${summary}`), ''].join(
          '\n',
        ),
        note: 'These work on this machine. Type help and a name to see an example.',
      };
    },
  },
];
