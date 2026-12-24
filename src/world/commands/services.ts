import type { Command } from '../command';
import { psError } from '../powershell/errors';

const displayNames: Record<string, string> = {
  W3SVC: 'World Wide Web Publishing Service',
};

/** Programs that run in the background. */
export const commands: Command[] = [
  {
    name: 'Get-Service',
    aliases: ['gsv'],
    summary: 'See whether a service is running',
    example: 'Get-Service W3SVC',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.management/get-service',
    params: [{ name: 'Name', position: 0, aliases: ['ServiceName'] }, { name: 'DisplayName' }],
    errorId: 'Microsoft.PowerShell.Commands.GetServiceCommand',
    run: ({ on, machine, line, get }) => {
      const wanted = get('Name') ?? get('DisplayName') ?? '*';
      const pattern = new RegExp(
        `^${wanted
          .replace(/[.+^${}()|[\]\\]/g, '\\$&')
          .replace(/\*/g, '.*')
          .replace(/\?/g, '.')}$`,
        'i',
      );
      const found = Object.entries(machine.services ?? {}).filter(([name]) =>
        pattern.test(get('DisplayName') ? (displayNames[name] ?? name) : name),
      );
      if (found.length === 0 && !/[*?]/.test(wanted)) {
        return {
          text: psError({
            from: 'Get-Service',
            message: `Cannot find any service with service name '${wanted}'.`,
            line,
            about: `ObjectNotFound: (${wanted}:String) [Get-Service], ServiceCommandException`,
            id: 'NoServiceFoundForGivenName,Microsoft.PowerShell.Commands.GetServiceCommand',
          }),
        };
      }
      return {
        objects: {
          items: found.map(([name, status]) => ({
            Status: status,
            Name: name,
            DisplayName: displayNames[name] ?? name,
          })),
          layout: [{ head: 'Status', width: 8 }, { head: 'Name', width: 18 }, 'DisplayName'],
        },
        observed: found.map(([name, status]) => ({
          saw: { topic: 'service.read', on, name, status },
          in: ['Status'],
        })),
      };
    },
  },
];
