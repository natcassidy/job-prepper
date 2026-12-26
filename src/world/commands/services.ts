import type { Machine, StartType, World } from '../../engine/contract';
import type { Call, Command } from '../command';
import { DATABASE } from '../names';
import { psError } from '../powershell/errors';
import { startService, startType, wontStart } from '../service';

const learn = 'https://learn.microsoft.com/powershell/module/microsoft.powershell.management';

const displayNames: Record<string, string> = {
  W3SVC: 'World Wide Web Publishing Service',
  RemoteAccess: 'Routing and Remote Access',
  [DATABASE]: 'SQL Server (MSSQLSERVER)',
};

const name = { name: 'Name', position: 0, aliases: ['ServiceName'] };
const startTypes: StartType[] = ['Automatic', 'Manual', 'Disabled'];

/** Programs that run in the background. */
export const commands: Command[] = [
  {
    name: 'Get-Service',
    aliases: ['gsv'],
    summary: 'See whether a service is running',
    example: 'Get-Service | Format-List Name, Status, StartType',
    source: `${learn}/get-service`,
    params: [name, { name: 'DisplayName' }],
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
      const found = Object.entries(machine.services ?? {}).filter(([each]) =>
        pattern.test(get('DisplayName') ? (displayNames[each] ?? each) : each),
      );
      if (found.length === 0 && !/[*?]/.test(wanted)) {
        return { text: noService('Get-Service', wanted, line) };
      }
      return {
        objects: {
          items: found.map(([each, status]) => ({
            Status: status,
            Name: each,
            DisplayName: displayNames[each] ?? each,
            StartType: startType(machine, each),
          })),
          layout: [{ head: 'Status', width: 8 }, { head: 'Name', width: 18 }, 'DisplayName'],
          list: ['Name', 'DisplayName', 'Status', 'StartType'],
        },
        observed: found.flatMap(([each, status]) => [
          { saw: { topic: 'service.read', on, name: each, status }, in: ['Status'] },
          {
            saw: { topic: 'service.start', on, name: each, type: startType(machine, each) },
            in: ['StartType'],
          },
        ]),
      };
    },
  },
  {
    name: 'Start-Service',
    aliases: ['sasv'],
    summary: 'Start a service that’s stopped',
    example: 'Start-Service W3SVC',
    source: `${learn}/start-service`,
    params: [name, { name: 'PassThru', isSwitch: true }],
    errorId: 'Microsoft.PowerShell.Commands.StartServiceCommand',
    run: (call) => starting('Start-Service', call),
  },
  {
    name: 'Restart-Service',
    summary: 'Stop a service and start it again. Anyone using it is cut off',
    example: 'Restart-Service W3SVC',
    source: `${learn}/restart-service`,
    params: [name, { name: 'Force', isSwitch: true }, { name: 'PassThru', isSwitch: true }],
    errorId: 'Microsoft.PowerShell.Commands.RestartServiceCommand',
    run: (call) => starting('Restart-Service', call),
  },
  {
    name: 'Set-Service',
    summary: 'Change how a service starts when the computer does',
    example: 'Set-Service -Name W3SVC -StartupType Automatic',
    source: `${learn}/set-service`,
    params: [name, { name: 'StartupType', aliases: ['StartMode', 'SM', 'ST'] }, { name: 'Status' }],
    errorId: 'Microsoft.PowerShell.Commands.SetServiceCommand',
    run: ({ on, machine, line, get }) => {
      const service = called(machine, get('Name'));
      if (!service) return { text: noService('Set-Service', get('Name') ?? '', line) };
      const to = startTypes.find(
        (each) => each.toLowerCase() === get('StartupType')?.toLowerCase(),
      );
      if (!to) {
        return {
          text: '',
          note: `This console changes only -StartupType, to ${startTypes.join(', ')}.`,
        };
      }
      return {
        text: '',
        change: (draft) => {
          const server = draft.machines?.[on];
          if (server) server.startup = { ...server.startup, [service]: to };
        },
      };
    },
  },
];

function starting(
  command: 'Start-Service' | 'Restart-Service',
  { world, on, machine, line, get }: Call,
) {
  const wanted = get('Name') ?? '';
  const service = called(machine, wanted);
  if (!service) return { text: noService(command, wanted, line) };
  const failure = wontStart(world, on, service);
  const refused = failure === 'expired' || failure === 'wrong password';
  const change = (draft: World) => startService(draft, on, service);
  if (startType(machine, service) === 'Disabled' || refused) {
    return {
      text: psError({
        from: command,
        message: `Service '${displayNames[service] ?? service} (${service})' cannot be started due to the following error: Cannot start service ${service} on computer '.'.`,
        line,
        about: `OpenError: (System.ServiceProcess.ServiceController:ServiceController) [${command}], ServiceCommandException`,
        id: `CouldNotStartService,Microsoft.PowerShell.Commands.${command.replace('-', '')}Command`,
      }),
      ...(refused
        ? { note: 'Something is keeping it from starting. The System log might say what.', change }
        : {
            note: 'Something is keeping it from starting. Its StartType might say what: Get-Service | Format-List',
          }),
    };
  }
  return {
    text: '',
    change,
    ...(failure && { note: 'It started, and a few seconds later it had stopped again.' }),
  };
}

/** A service by its name, whatever its capitals. */
function called(machine: Machine, wanted = ''): string | undefined {
  return Object.keys(machine.services ?? {}).find(
    (each) => each.toLowerCase() === wanted.toLowerCase(),
  );
}

function noService(command: string, wanted: string, line: string): string {
  return psError({
    from: command,
    message: `Cannot find any service with service name '${wanted}'.`,
    line,
    about: `ObjectNotFound: (${wanted}:String) [${command}], ServiceCommandException`,
    id: `NoServiceFoundForGivenName,Microsoft.PowerShell.Commands.${command.replace('-', '')}Command`,
  });
}
