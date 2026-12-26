import type { Machine, World } from '../../engine/contract';
import type { Command, Output } from '../command';
import { psError } from '../powershell/errors';
import { startService, startType } from '../service';
import { controller, findsDomain } from '../signin';
import { finish } from '../updates';

const learn = 'https://learn.microsoft.com/powershell/module';
const windows = 'https://learn.microsoft.com/windows-server/administration/windows-commands';

/** Whether a computer can get to the domain, and whether the domain still knows it. */
export const commands: Command[] = [
  {
    name: 'nltest',
    summary: 'See whether this computer can find a domain controller',
    example: 'nltest /dsgetdc:centre.test /force',
    source:
      'https://learn.microsoft.com/troubleshoot/windows-server/active-directory/domain-join-networking-errors',
    run: ({ world, on, machine, words }) => {
      const [, asked] = /^\/dsgetdc:?(.*)$/i.exec(words[0] ?? '') ?? [];
      if (asked === undefined) {
        return {
          text: '',
          note: 'This console knows /dsgetdc: and a domain, such as centre.test.',
        };
      }
      const domain = controller(world);
      const known = ['', 'centre', 'centre.test'].includes(asked.toLowerCase());
      if (!domain || !known || !findsDomain(world, machine)) {
        return {
          text: 'Getting DC name failed: Status = 1355 0x54b ERROR_NO_SUCH_DOMAIN',
          observed: known ? [{ topic: 'domain.found', on, ok: false }] : [],
        };
      }
      const site = 'Default-First-Site-Name';
      return {
        text: [
          `           DC: \\\\${domain.host}.centre.test`,
          `      Address: \\\\${domain.ip}`,
          '     Dom Guid: 7c2f41d8-5e0b-4a96-b3d7-90e1c6a8f254',
          '     Dom Name: centre.test',
          '  Forest Name: centre.test',
          ` Dc Site Name: ${site}`,
          `Our Site Name: ${site}`,
          '        Flags: PDC GC DS LDAP KDC TIMESERV WRITABLE DNS_DC DNS_DOMAIN DNS_FOREST CLOSE_SITE FULL_SECRET WS DS_8 DS_9 DS_10 KEYLIST',
          'The command completed successfully',
        ].join('\n'),
        observed: [{ topic: 'domain.found', on, ok: true }],
      };
    },
  },
  {
    name: 'Test-ComputerSecureChannel',
    summary: 'See whether the domain still trusts this computer. -Repair puts it right',
    example: 'Test-ComputerSecureChannel',
    source: `${learn}/microsoft.powershell.management/test-computersecurechannel`,
    params: [
      { name: 'Repair', isSwitch: true },
      { name: 'Credential' },
      { name: 'Server' },
      { name: 'Verbose', isSwitch: true },
    ],
    errorId: 'Microsoft.PowerShell.Commands.TestComputerSecureChannelCommand',
    run: ({ world, on, machine, line, get, has }) => {
      const fail = (message: string, kind: string, id: string): Output => ({
        text: psError({
          from: 'Test-ComputerSecureChannel',
          message,
          line,
          about: `${kind}: (${machine.host}:String) [Test-ComputerSecureChannel], InvalidOperationException`,
          id: `${id},Microsoft.PowerShell.Commands.TestComputerSecureChannelCommand`,
        }),
      });
      if (machine.accounts) {
        return {
          text: '',
          note: 'This is a domain controller, and the test only means something on the computers that join. Try it on one of those.',
        };
      }
      if (machine.joined === false) {
        return fail(
          'Cannot verify the secure channel password for the local computer. The local computer is not currently part of a domain.',
          'InvalidOperation',
          'ComputerNotInDomain',
        );
      }
      const missing = 'The specified domain either does not exist or could not be contacted';
      if (!findsDomain(world, machine)) {
        return has('Repair')
          ? fail(
              `Cannot reset the secure channel password for the computer account in the domain. Operation failed with the following exception: ${missing}.`,
              'OperationStopped',
              'FailToResetPasswordOnDomain',
            )
          : {
              // Its source says this comes back as False, and we couldn't find it written down.
              text: '',
              note: 'This PC can’t find a domain controller, so there’s nobody to test the trust with. A real PC may print False here, and it wouldn’t mean that the trust is broken.',
              observed: [{ topic: 'trust.untested', on }],
            };
      }
      if (!has('Repair')) {
        const ok = !machine.untrusted;
        return { text: ok ? 'True' : 'False', observed: [{ topic: 'trust.tested', on, ok }] };
      }
      if (!get('Credential')) {
        return {
          text: '',
          note: 'You’re signed in with the PC’s own administrator account, which the domain doesn’t know. Say who may change it: -Credential CENTRE\\support',
        };
      }
      return {
        text: 'True',
        note: 'It asked for that account’s password first.',
        change: (draft) => {
          const fixed = draft.machines?.[on];
          if (fixed) delete fixed.untrusted;
        },
      };
    },
  },
  {
    name: 'Restart-Computer',
    summary: 'Restart a computer. Anyone using it loses what they haven’t saved',
    example: 'Restart-Computer',
    source: `${learn}/microsoft.powershell.management/restart-computer`,
    params: [
      { name: 'ComputerName', position: 0, aliases: ['CN'] },
      { name: 'Force', isSwitch: true },
    ],
    errorId: 'Microsoft.PowerShell.Commands.RestartComputerCommand',
    run: ({ world, on, line, get, has }) => {
      const asked = get('ComputerName')
        ?.toLowerCase()
        .replace(/\.centre\.test$/, '');
      const [key, machine] =
        Object.entries(world.machines ?? {}).find(([name, { host }]) =>
          asked ? host.toLowerCase() === asked : name === on,
        ) ?? [];
      if (!key || !machine) return { text: '', note: `There’s no computer called ${asked} here.` };
      if (machine.sessions?.length && !has('Force')) {
        return {
          text: psError({
            from: 'Restart-Computer',
            message: `Failed to restart the computer ${machine.host} with the following error message: The system shutdown cannot be initiated because there are other users logged on to the computer.`,
            line,
            about: `OperationStopped: (${machine.host}:String) [Restart-Computer], InvalidOperationException`,
            id: 'RestartcomputerFailed,Microsoft.PowerShell.Commands.RestartComputerCommand',
          }),
        };
      }
      return {
        text: '',
        note: 'It restarts, and it’s back in a few minutes.',
        change: (draft) => restart(draft, key),
      };
    },
  },
  {
    name: 'gpupdate',
    summary: 'Have this computer fetch the domain’s rules for it now, without waiting',
    example: 'gpupdate',
    source: `${windows}/gpupdate`,
    run: ({ world, on, machine }) => {
      if (machine.untrusted) {
        return {
          text: '',
          note: 'It fails. The domain hands out rules only to computers it recognizes.',
        };
      }
      if (!findsDomain(world, machine)) {
        return {
          text: '',
          note: 'It fails. The rules come from a domain controller, and this computer can’t find one.',
        };
      }
      return {
        text: [
          ...['Updating policy...', '', 'Computer Policy update has completed successfully.'],
          'User Policy update has completed successfully.',
        ].join('\n'),
        change: (draft) => {
          const updated = draft.machines?.[on];
          if (updated) readPolicy(draft, updated);
        },
      };
    },
  },
  {
    name: 'Add-LocalGroupMember',
    aliases: ['algm'],
    summary: 'Add someone to a group on this computer, such as Administrators',
    example: 'Add-LocalGroupMember -Group Administrators -Member CENTRE\\sam',
    source: `${learn}/microsoft.powershell.localaccounts/add-localgroupmember`,
    params: [
      { name: 'Group', position: 0 },
      { name: 'Member', position: 1 },
    ],
    errorId: 'Microsoft.PowerShell.Commands.AddLocalGroupMemberCommand',
    run: ({ world, on, machine, get }) => {
      const who = (get('Member') ?? '').replace(/^centre\\/i, '').toLowerCase();
      if (get('Group')?.toLowerCase() !== 'administrators') {
        return { text: '', note: 'This console only has the group Administrators.' };
      }
      if (!controller(world)?.accounts?.[who]) {
        return { text: '', note: `The domain has nobody called ${who || 'that'}.` };
      }
      if (!findsDomain(world, machine) || machine.untrusted) {
        return {
          text: '',
          note: 'The PC would have to look that name up in the domain, and it can’t right now.',
        };
      }
      return {
        text: '',
        change: (draft) => {
          const changed = draft.machines?.[on];
          if (changed) changed.admins = [...(changed.admins ?? []), who];
        },
      };
    },
  },
];

/** The domain's rules for this computer, by where it's filed. It has to be able to ask for them. */
function readPolicy(draft: World, machine: Machine) {
  if (machine.unit && findsDomain(draft, machine) && !machine.untrusted)
    machine.rules = machine.unit;
}

/** What a restart does: everyone's signed out, services start, and the domain's rules are read again. */
function restart(draft: World, on: string) {
  const machine = draft.machines?.[on] as Machine;
  if (machine.sessions) machine.sessions = [];
  finish(machine, draft.now);
  readPolicy(draft, machine);
  for (const name of Object.keys(machine.services ?? {})) {
    if (startType(machine, name) === 'Automatic') startService(draft, on, name);
    else if (machine.services) machine.services[name] = 'Stopped';
  }
}
