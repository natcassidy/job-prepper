import type { Machine } from '../../engine/contract';
import type { Command } from '../command';
import { psError } from '../powershell/errors';
import { isInside } from '../vpn';

const learn = 'https://learn.microsoft.com/powershell/module';
const has = (machine: Machine) => !!machine.vpn;

/** The VPN connection on a laptop. */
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
