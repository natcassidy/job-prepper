import type { Machine } from '../../engine/contract';
import type { Command } from '../command';
import { controller, isTrusted, reachesDomain, TIME } from '../domain';
import { psError } from '../powershell/errors';

const learn = 'https://learn.microsoft.com';
const joined = (machine: Machine) => machine.joined !== false && !machine.accounts;

/** What a PC has with the domain: its own account there, and the time. */
export const commands: Command[] = [
  {
    name: 'Test-ComputerSecureChannel',
    summary: 'See whether the domain accepts this computer. -Repair sets that right',
    example: 'Test-ComputerSecureChannel',
    source: `${learn}/powershell/module/microsoft.powershell.management/test-computersecurechannel`,
    on: joined,
    params: [
      { name: 'Repair', isSwitch: true },
      { name: 'Credential' },
      { name: 'Server' },
      { name: 'Verbose', isSwitch: true },
    ],
    errorId: 'Microsoft.PowerShell.Commands.TestComputerSecureChannelCommand',
    run: ({ world, on, machine, line, get, has }) => {
      const ok = isTrusted(world, machine);
      if (!has('Repair') || ok) {
        return {
          text: ok ? 'True' : 'False',
          observed: [{ topic: 'computer.trusted', on, ok }],
        };
      }
      if (!get('Credential')) {
        return {
          text: '',
          note: 'You’re signed in as this PC’s own administrator, and the domain doesn’t know that account. Add one it does know: -Credential CENTRE\\support.',
        };
      }
      if (!reachesDomain(world, machine)) {
        // https://github.com/PowerShell/PowerShell/blob/v6.0.0-alpha.9/src/Microsoft.PowerShell.Commands.Management/resources/ComputerResources.resx
        return {
          text: psError({
            from: 'Test-ComputerSecureChannel',
            message:
              'Cannot reset the secure channel password for the computer account in the domain. Operation failed with the following exception: The specified domain either does not exist or could not be contacted.',
            line,
            about: `OperationStopped: (${machine.host}:String) [Test-ComputerSecureChannel], InvalidOperationException`,
            id: 'FailToResetPasswordOnDomain,Microsoft.PowerShell.Commands.TestComputerSecureChannelCommand',
          }),
          observed: [{ topic: 'computer.trusted', on, ok }],
        };
      }
      return {
        text: 'True',
        note: 'It asks for that account’s password in a window of its own. Microsoft’s steps end with a restart, so do that before you hand the PC back.',
        change: (draft) => {
          delete draft.machines?.[on]?.trustLost;
        },
      };
    },
  },
  {
    name: 'w32tm',
    summary: 'See where a computer gets its time, with /query /source, or correct it, with /resync',
    example: 'w32tm /query /source',
    source: `${learn}/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings`,
    on: (machine) => !!machine.services?.[TIME],
    run: ({ world, on, machine, words }) => {
      const asked = words.map((word) => word.toLowerCase().replace(/^-/, '/'));
      const does = asked.includes('/resync')
        ? 'resync'
        : asked.includes('/query') && asked.includes('/source')
          ? 'source'
          : undefined;
      if (!does)
        return { text: '', note: 'This console knows w32tm /query /source and w32tm /resync.' };
      if (machine.services?.[TIME] !== 'Running') {
        return {
          text: 'The following error occurred: The service has not been started. (0x80070426)',
          observed: [{ topic: 'service.read', on, name: TIME, status: 'Stopped' }],
        };
      }
      const trusted = isTrusted(world, machine);
      if (does === 'source') {
        return { text: trusted ? `${controller(world)?.host}.centre.test` : 'Local CMOS Clock' };
      }
      return trusted
        ? {
            text: 'Sending resync command to local computer\nThe command completed successfully.',
            change: (draft) => {
              delete draft.machines?.[on]?.clock;
            },
          }
        : {
            text: 'Sending resync command to local computer\nThe computer did not resync because no time data was available.',
          };
    },
  },
  {
    name: 'Set-ADAccountPassword',
    summary: 'Give someone a new password',
    example: 'Set-ADAccountPassword -Identity dana -Reset -NewPassword (Read-Host -AsSecureString)',
    source: `${learn}/powershell/module/activedirectory/set-adaccountpassword`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'Identity', position: 0 },
      { name: 'Reset', isSwitch: true },
      { name: 'NewPassword' },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.SetADAccountPassword',
    run: ({ world, on, machine, get, has }) => {
      const who = (get('Identity') ?? '').replace(/^centre\\/i, '').toLowerCase();
      if (!machine.accounts?.[who]) {
        return { text: '', note: 'Say whose, by the name they sign in with: -Identity dana.' };
      }
      if (!has('Reset')) {
        return {
          text: '',
          note: 'Without -Reset it asks for the old password, which only they know.',
        };
      }
      if (!get('NewPassword')) {
        return {
          text: '',
          note: 'Give it a new one: -NewPassword (Read-Host -AsSecureString). That asks you for it.',
        };
      }
      return {
        text: '',
        note: 'Read-Host asks for the new password, and doesn’t show it as you type.',
        change: (draft) => {
          const account = draft.machines?.[on]?.accounts?.[who];
          if (account) account.passwords = [...(account.passwords ?? []), world.now];
        },
      };
    },
  },
];
