import type { Machine } from '../../engine/contract';
import type { Command } from '../command';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';
import { decimal, failures, isInside } from '../vpn';

const learn = 'https://learn.microsoft.com/powershell/module';
const has = (machine: Machine) => !!machine.vpn;

/** The VPN connection on a laptop, and what the event log says about it. */
export const commands: Command[] = [
  {
    name: 'Get-VpnConnection',
    summary: 'See where a VPN connection goes, and whether it’s connected',
    example: 'Get-VpnConnection | Format-List Name, ServerAddress, TunnelType, ConnectionStatus',
    source: `${learn}/vpnclient/get-vpnconnection`,
    on: has,
    params: [
      { name: 'Name', position: 0 },
      { name: 'AllUserConnection', isSwitch: true },
    ],
    run: ({ world, on, machine, line, get }) => {
      const { vpn } = machine;
      const wanted = get('Name');
      if (!vpn || (wanted && !isCalled(vpn.name, wanted))) {
        return { text: notFound('Get-VpnConnection', wanted ?? '', line) };
      }
      return {
        objects: {
          items: [
            {
              Name: vpn.name,
              ServerAddress: vpn.server,
              AllUserConnection: 'False',
              Guid: '{5E2D7A10-3C41-4B6F-9A58-0D7C1E93B264}',
              TunnelType: 'Sstp',
              AuthenticationMethod: '{MsChapv2}',
              EncryptionLevel: 'Required',
              L2tpIPsecAuth: '',
              UseWinlogonCredential: 'False',
              EapConfigXmlStream: '',
              ConnectionStatus: isInside(world, machine) ? 'Connected' : 'Disconnected',
              RememberCredential: 'True',
              SplitTunneling: 'False',
              DnsSuffix: '',
              IdleDisconnectSeconds: '0',
            },
          ],
        },
        observed: [
          { saw: { topic: 'vpn.settings', on, server: vpn.server }, in: ['ServerAddress'] },
        ],
      };
    },
  },
  {
    name: 'Set-VpnConnection',
    summary: 'Change where a VPN connection goes',
    example: 'Set-VpnConnection -Name "Centre VPN" -ServerAddress vpn.centre.test',
    source: `${learn}/vpnclient/set-vpnconnection`,
    on: has,
    params: [
      { name: 'Name', position: 0 },
      { name: 'ServerAddress', position: 1 },
      { name: 'Force', isSwitch: true },
      { name: 'PassThru', isSwitch: true },
    ],
    run: ({ on, machine, line, get }) => {
      const wanted = get('Name') ?? '';
      const server = get('ServerAddress');
      if (!machine.vpn || !isCalled(machine.vpn.name, wanted)) {
        return { text: notFound('Set-VpnConnection', wanted, line) };
      }
      if (!server) return { text: '', note: 'This console only changes the -ServerAddress.' };
      return {
        text: '',
        change: (draft) => {
          const vpn = draft.machines?.[on]?.vpn;
          if (vpn) vpn.server = server;
        },
      };
    },
  },
  {
    name: 'Get-WinEvent',
    summary: 'Read an event log. VPN connections are logged by RasClient',
    example: 'Get-WinEvent -ProviderName RasClient -MaxEvents 1 | Format-List TimeCreated, Message',
    source: `${learn}/microsoft.powershell.diagnostics/get-winevent`,
    on: has,
    params: [
      { name: 'LogName', position: 0 },
      { name: 'ProviderName' },
      { name: 'MaxEvents' },
      { name: 'FilterHashtable' },
    ],
    errorId: 'Microsoft.PowerShell.Commands.GetWinEventCommand',
    run: ({ on, machine, line, get }) => {
      const asked = get('ProviderName') ?? get('LogName') ?? '';
      if (!/^(rasclient|application)$/i.test(asked)) {
        return {
          text: '',
          note: 'This console’s log only has VPN connections. Ask for them with -ProviderName RasClient.',
        };
      }
      const found = (machine.failures ?? []).slice(0, Number(get('MaxEvents') ?? 100));
      if (found.length === 0) {
        return {
          text: psError({
            from: 'Get-WinEvent',
            message: 'No events were found that match the specified selection criteria.',
            line,
            about: 'ObjectNotFound: (:) [Get-WinEvent], Exception',
            id: 'NoMatchingEventsFound,Microsoft.PowerShell.Commands.GetWinEventCommand',
          }),
        };
      }
      const who = `${machine.joined === false ? machine.host : 'CENTRE'}\\${machine.user ?? 'user'}`;
      return {
        objects: {
          before: '\n\n   ProviderName: RasClient\n',
          items: found.map(({ at, code }) => ({
            TimeCreated: when(at),
            ProviderName: 'RasClient',
            Id: '20227',
            LevelDisplayName: 'Error',
            Message: `CoId={8D1F4C7E-52B0-4E0A-B7C6-91A3F05D2E48}: The user ${who} dialed a connection named ${machine.vpn?.name} which has failed. The error code returned on failure is ${decimal(code)}.`,
          })),
          layout: ['TimeCreated', { head: 'Id', width: 8 }, 'LevelDisplayName', 'Message'],
          list: ['TimeCreated', 'ProviderName', 'Id', 'Message'],
        },
        observed: found.map(({ code }) => ({
          saw: {
            topic: 'vpn.logged',
            on,
            why: Object.values(failures).find((each) => each.code === code)?.why ?? '',
          },
          in: ['Message'],
          text: `${decimal(code)}`,
        })),
      };
    },
  },
];

function isCalled(name: string, typed: string): boolean {
  return name.toLowerCase() === typed.toLowerCase();
}

function notFound(command: string, name: string, line: string): string {
  return psError({
    from: command,
    message: `VPN connection ${name} was not found. : The system could not find the phone book entry for this connection.`,
    line,
    about: `ObjectNotFound: (${name}:root/Microsoft/...S_VpnConnection) [${command}], CimException`,
    id: `VPN 623,${command}`,
  });
}
