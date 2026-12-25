import type { Command } from '../command';
import { behind } from '../passwords';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';

const learn = 'https://learn.microsoft.com';
const cmd = `${learn}/windows-server/administration/windows-commands`;
const ad = `${learn}/powershell/module/activedirectory`;

/** Who's signed in where, which passwords are saved, and accounts that have locked. */
export const commands: Command[] = [
  {
    name: 'quser',
    summary: 'See who’s signed in to a computer, and since when',
    example: 'quser',
    source: `${cmd}/quser`,
    on: (machine) => !!machine.sessions,
    run: ({ world, on, machine, words }) => {
      if (words.some((word) => word.startsWith('/'))) {
        return {
          text: '',
          note: 'This console asks only the computer it’s on. Choose another one instead.',
        };
      }
      const [who] = words;
      const found = (machine.sessions ?? []).filter(
        (each) => !who || each.who === who.toLowerCase(),
      );
      if (found.length === 0) return { text: `No User exists for ${who ?? '*'}` };
      return {
        text: [
          ' USERNAME              SESSIONNAME        ID  STATE   IDLE TIME  LOGON TIME',
          ...found.map(
            ({ id, who: name, since, idle }) =>
              ` ${name.padEnd(40)}${String(id).padStart(3)}  Disc    ${idle.padStart(9)}  ${when(since).replace(/:\d\d ([AP]M)/, ' $1')}`,
          ),
        ].join('\n'),
        observed: found.map(({ who: name, since }) => ({
          topic: 'session.read',
          on,
          who: name,
          old: behind(world, name, since) > 0,
        })),
      };
    },
  },
  {
    name: 'logoff',
    summary: 'Sign somebody out, by the ID that quser gives. Unsaved work is lost',
    example: 'logoff 2',
    source: `${cmd}/logoff`,
    on: (machine) => !!machine.sessions,
    run: ({ on, machine, words }) => {
      const id = Number(words[0]);
      if (!machine.sessions?.some((each) => each.id === id)) {
        return { text: '', note: 'Say which session, by its ID. quser lists them.' };
      }
      return {
        text: '',
        change: (draft) => {
          const pc = draft.machines?.[on];
          if (pc) pc.sessions = (pc.sessions ?? []).filter((each) => each.id !== id);
        },
      };
    },
  },
  {
    name: 'cmdkey',
    summary:
      'See the passwords Windows has saved for someone, with /list, or remove one, with /delete',
    example: 'cmdkey /list',
    source: `${cmd}/cmdkey`,
    on: (machine) => !!machine.savedPasswords,
    run: ({ on, machine, words }) => {
      const [, option, target = ''] = /^[/-](list|delete)(?::(.*))?$/i.exec(words.join('')) ?? [];
      const saved = machine.savedPasswords ?? [];
      if (option?.toLowerCase() === 'list') {
        const found = saved.filter((each) => !target || same(each.target, target));
        return {
          text: [
            '',
            `Currently stored credentials${target ? ` for ${target}` : ''}:`,
            '',
            ...(found.length
              ? found.flatMap((each) => [
                  `    Target: Domain:target=${each.target}`,
                  '    Type: Domain Password',
                  `    User: CENTRE\\${each.who}`,
                  '',
                ])
              : ['* NONE *', '']),
          ].join('\n'),
          observed: found.map((each) => ({ topic: 'saved.listed', on, ...pick(each) })),
          note: 'Everyone who uses a PC has a list of their own. Priya is signed in, so this one is hers.',
        };
      }
      if (option?.toLowerCase() === 'delete' && target) {
        if (!saved.some((each) => same(each.target, target))) {
          return { text: '\nCMDKEY: Element not found.\n' };
        }
        return {
          text: '\nCMDKEY: Credential deleted successfully.\n',
          change: (draft) => {
            const pc = draft.machines?.[on];
            if (pc) {
              pc.savedPasswords = saved.filter((each) => !same(each.target, target));
            }
          },
        };
      }
      return { text: '', note: 'This console knows cmdkey /list and cmdkey /delete:NAME.' };
    },
  },
  {
    name: 'Unlock-ADAccount',
    summary: 'Unlock someone’s account. Their password stays the same',
    example: 'Unlock-ADAccount -Identity priya',
    source: `${ad}/unlock-adaccount`,
    on: (machine) => !!machine.accounts,
    params: [{ name: 'Identity', position: 0 }],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.UnlockADAccount',
    run: ({ on, machine, line, get }) => {
      const who = (get('Identity') ?? '').replace(/^centre\\/i, '').toLowerCase();
      if (!who) return { text: '', note: 'Say whose: Unlock-ADAccount -Identity priya.' };
      if (!machine.accounts?.[who]) {
        return {
          text: psError({
            from: 'Unlock-ADAccount',
            message: `Cannot find an object with identity: '${who}' under: 'DC=centre,DC=test'.`,
            line,
            about: `ObjectNotFound: (${who}:ADAccount) [Unlock-ADAccount], ADIdentityNotFoundException`,
            id: 'ActiveDirectoryCmdlet:Microsoft.ActiveDirectory.Management.ADIdentityNotFoundException,Microsoft.ActiveDirectory.Management.Commands.UnlockADAccount',
          }),
        };
      }
      return {
        text: '',
        change: (draft) => {
          const theirs = draft.machines?.[on]?.accounts?.[who];
          if (theirs) theirs.locked = false;
        },
      };
    },
  },
  {
    name: 'Search-ADAccount',
    summary: 'List the accounts that are locked',
    example: 'Search-ADAccount -LockedOut | Format-Table Name, LockedOut',
    source: `${ad}/search-adaccount`,
    on: (machine) => !!machine.accounts,
    params: [{ name: 'LockedOut', isSwitch: true }],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.SearchADAccount',
    run: ({ on, machine, has }) => {
      if (!has('LockedOut')) return { text: '', note: 'This console looks only for -LockedOut.' };
      const found = Object.entries(machine.accounts ?? {}).filter(([, each]) => each.locked);
      return {
        objects: {
          items: found.map(([who, each]) => ({
            Enabled: each.enabled ? 'True' : 'False',
            LockedOut: 'True',
            Name: each.name,
            ObjectClass: 'user',
            SamAccountName: who,
          })),
          list: ['Enabled', 'LockedOut', 'Name', 'ObjectClass', 'SamAccountName'],
        },
        observed: found.map(([who]) => ({
          saw: { topic: 'account.read', on, who, ok: false },
          in: ['LockedOut', 'Name'],
        })),
      };
    },
  },
  {
    name: 'Get-ADDefaultDomainPasswordPolicy',
    summary: 'See the domain’s rules for passwords, and how many wrong ones lock an account',
    example: 'Get-ADDefaultDomainPasswordPolicy | Format-List LockoutThreshold, LockoutDuration',
    source: `${ad}/get-addefaultdomainpasswordpolicy`,
    on: (machine) => !!machine.accounts,
    params: [{ name: 'Identity', position: 0 }],
    run: ({ on, machine }) => {
      const { locksAfter = 10 } = machine;
      return {
        objects: {
          items: [
            {
              ComplexityEnabled: 'True',
              DistinguishedName: 'DC=centre,DC=test',
              LockoutDuration: '00:00:00',
              LockoutObservationWindow: '00:30:00',
              LockoutThreshold: String(locksAfter),
              MaxPasswordAge: '180.00:00:00',
              MinPasswordAge: '1.00:00:00',
              MinPasswordLength: '14',
              PasswordHistoryCount: '24',
            },
          ],
        },
        observed: [
          { saw: { topic: 'policy.read', on, after: locksAfter }, in: ['LockoutThreshold'] },
        ],
      };
    },
  },
  {
    name: 'Set-ADDefaultDomainPasswordPolicy',
    summary: 'Change how many wrong passwords lock an account, for everyone',
    example: 'Set-ADDefaultDomainPasswordPolicy -Identity centre.test -LockoutThreshold 10',
    source: `${ad}/set-addefaultdomainpasswordpolicy`,
    on: (machine) => !!machine.accounts,
    params: [{ name: 'Identity', position: 0 }, { name: 'LockoutThreshold' }],
    run: ({ on, get }) => {
      const after = Number(get('LockoutThreshold'));
      if (!get('LockoutThreshold') || !(after >= 0)) {
        return { text: '', note: 'This console changes only -LockoutThreshold, to a number.' };
      }
      return {
        text: '',
        change: (draft) => {
          const server = draft.machines?.[on];
          if (server) server.locksAfter = after;
        },
      };
    },
  },
];

const same = (one: string, other: string) => one.toLowerCase() === other.toLowerCase();
const pick = ({ target, who }: { target: string; who: string }) => ({ target, who });
