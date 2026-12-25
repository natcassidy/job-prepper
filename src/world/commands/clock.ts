import type { Command } from '../command';
import { timeOn } from '../trust';

/** What time a computer thinks it is. */
export const commands: Command[] = [
  {
    name: 'Get-Date',
    summary: 'See the date and time this computer has',
    example: 'Get-Date',
    source: 'https://learn.microsoft.com/powershell/module/microsoft.powershell.utility/get-date',
    params: [{ name: 'Date', position: 0 }, { name: 'Format' }],
    errorId: 'Microsoft.PowerShell.Commands.GetDateCommand',
    run: ({ world, on, machine, get }) => {
      if (get('Date') || get('Format')) {
        return { text: '', note: 'This console only shows the date and time as they are now.' };
      }
      const now = timeOn(world, machine);
      const shown = new Date(`${now.slice(0, 16)}:00Z`).toLocaleString('en-US', {
        dateStyle: 'full',
        timeStyle: 'medium',
        timeZone: 'UTC',
      });
      return {
        // Windows leaves out the word that a browser puts between the date and the time.
        text: `\n${shown.replace(/(\d{4})(?:,| at) /, '$1 ').replace(/\u202f/g, ' ')}\n`,
        observed: [{ topic: 'clock.read', on, right: now === world.now }],
      };
    },
  },
];
