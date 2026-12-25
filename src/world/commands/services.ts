import type { Command } from '../command';
import { psError } from '../powershell/errors';

const displayNames: Record<string, string> = {
  W3SVC: 'World Wide Web Publishing Service',
  RemoteAccess: 'Routing and Remote Access',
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
        return { text: noService('Get-Service', wanted, line) };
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
  {
    name: 'Restart-Service',
    summary: 'Stop a service and start it again. Anyone using it is cut off',
    example: 'Restart-Service W3SVC',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.management/restart-service',
    params: [
      { name: 'Name', position: 0, aliases: ['ServiceName'] },
      { name: 'Force', isSwitch: true },
      { name: 'PassThru', isSwitch: true },
    ],
    errorId: 'Microsoft.PowerShell.Commands.RestartServiceCommand',
    run: ({ on, machine, line, get }) => {
      const wanted = get('Name') ?? '';
      const name = Object.keys(machine.services ?? {}).find(
        (each) => each.toLowerCase() === wanted.toLowerCase(),
      );
      if (!name) return { text: noService('Restart-Service', wanted, line) };
      return {
        text: '',
        change: (draft) => {
          const server = draft.machines?.[on];
          if (server?.services) server.services[name] = 'Running';
          // The VPN service reads its choice of certificate when it starts.
          if (name === 'RemoteAccess' && server?.vpnService) {
            server.vpnService.using = server.vpnService.chosen;
          }
        },
      };
    },
  },
];

function noService(command: string, wanted: string, line: string): string {
  return psError({
    from: command,
    message: `Cannot find any service with service name '${wanted}'.`,
    line,
    about: `ObjectNotFound: (${wanted}:String) [${command}], ServiceCommandException`,
    id: `NoServiceFoundForGivenName,Microsoft.PowerShell.Commands.${command.replace('-', '')}Command`,
  });
}
