import type { Update } from '../../engine/contract';
import type { Command, Output } from '../command';
import { when } from '../powershell/format';
import { build, inPlace, waiting } from '../updates';

const learn = 'https://learn.microsoft.com/powershell/module/microsoft.powershell.management';
const dism = 'https://learn.microsoft.com/windows-hardware/manufacture/desktop';

/** Windows updates: which ones are on a computer, and taking one off again. */
export const commands: Command[] = [
  {
    name: 'Get-HotFix',
    summary: 'List the updates on a computer. They don’t come in order, so sort them',
    example: 'Get-HotFix | Sort-Object InstalledOn',
    source: `${learn}/get-hotfix`,
    params: [{ name: 'Id', position: 0, aliases: ['HFID'] }, { name: 'Description' }],
    on: (machine) => !!machine.updates,
    errorId: 'Microsoft.PowerShell.Commands.GetHotFixCommand',
    run: ({ on, machine, get }) => {
      const id = get('Id')?.toLowerCase();
      const found = inPlace(machine)
        .filter((each) => !id || each.id.toLowerCase() === id)
        .sort((a, b) => a.id.localeCompare(b.id));
      if (found.length === 0)
        return { text: '', note: `${machine.label} doesn’t have ${get('Id')}.` };
      return {
        objects: {
          items: found.map((each) => ({
            Source: machine.host,
            Description: /\.NET/.test(each.title) ? 'Update' : 'Security Update',
            HotFixID: each.id,
            InstalledBy: 'NT AUTHORITY\\SYSTEM',
            InstalledOn: when(each.at.slice(0, 10)),
          })),
          layout: [
            { head: 'Source', width: 9 },
            { head: 'Description', width: 16 },
            'HotFixID',
            'InstalledBy',
            'InstalledOn',
          ],
        },
        observed: found.map((each) => ({
          saw: { topic: 'update.listed', on, id: each.id },
          in: ['HotFixID'],
        })),
        ...(waiting(machine).length > 0 && {
          note: 'An update that’s waiting for a restart isn’t always in this list yet.',
        }),
      };
    },
  },
  {
    name: 'DISM',
    summary: 'List the updates by the names Windows uses for them, or take one off',
    example: 'DISM /Online /Get-Packages',
    source: `${dism}/dism-operating-system-package-servicing-command-line-options`,
    on: (machine) => !!machine.updates,
    run: ({ on, machine, words }) => {
      const has = (option: string) =>
        words.some((word) => word.toLowerCase().startsWith(`/${option}`));
      const says = (lines: string[]) =>
        [
          ...['', 'Deployment Image Servicing and Management tool', 'Version: 10.0.26100.1', ''],
          ...[`Image Version: ${build(machine)}`, '', ...lines],
          ...['The operation completed successfully.', ''],
        ].join('\n');
      if (!has('online')) {
        return { text: '', note: 'Add /Online, for the Windows that’s running right now.' };
      }
      if (has('get-packages')) {
        return {
          text: says(['Packages listing:', '', ...(machine.updates ?? []).flatMap(listed)]),
          observed: [
            { topic: 'restart.pending', on, pending: waiting(machine).length > 0, listed: true },
            ...(machine.updates ?? []).map(({ id }) => ({ topic: 'update.listed', on, id })),
          ],
          note: 'A real server has a hundred or more. This console lists only the updates.',
        };
      }
      if (!has('remove-package')) {
        return { text: '', note: 'This console knows /Get-Packages and /Remove-Package.' };
      }
      const asked = words
        .find((word) => /^\/packagename:/i.test(word))
        ?.replace(/^\/packagename:/i, '')
        .toLowerCase();
      const update = machine.updates?.find(({ pack }) => pack.toLowerCase() === asked);
      if (!update) {
        return {
          text: '',
          note: 'There’s no package by that name. DISM /Online /Get-Packages lists them, and the name goes after /PackageName:.',
        };
      }
      if (!has('norestart')) {
        return {
          text: '',
          note: 'It would ask to restart the server as soon as it’s done. Add /NoRestart, and choose the time yourself.',
        };
      }
      return {
        text: says([`[${'='.repeat(26)}100.0%${'='.repeat(26)}]`]),
        note: 'It comes off when the server next restarts.',
        change: (draft) => {
          const found = draft.machines?.[on]?.updates?.find(({ id }) => id === update.id);
          if (found) found.leaving = true;
        },
      };
    },
  },
  {
    name: 'wusa',
    summary: 'Install or remove one update. It can’t remove Windows’ own monthly ones',
    example: 'wusa /uninstall /kb:5990117',
    source: 'https://support.microsoft.com/help/934307',
    on: (machine) => !!machine.updates,
    run: ({ words }): Output => ({
      text: '',
      note: words.some((word) => /^\/uninstall$/i.test(word))
        ? 'A window opens, and it says no. The monthly update comes in one package with a servicing update, and that can’t be removed. DISM can take off the rest: DISM /Online /Get-Packages.'
        : 'This console knows /uninstall.',
    }),
  },
];

function listed(each: Update): string[] {
  const state = each.leaving ? 'Uninstall' : each.unfinished ? 'Install' : '';
  return [
    `Package Identity : ${each.pack}`,
    `State : ${state ? `${state} Pending` : 'Installed'}`,
    `Release Type : ${/\.NET/.test(each.title) ? 'Update' : 'Security Update'}`,
    `Install Time : ${state ? '' : when(each.at).replace(/:\d\d (?=[AP]M)/, ' ')}`.trimEnd(),
    '',
  ];
}
