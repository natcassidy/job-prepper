import type { Command } from '../command';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';

const learn = 'https://learn.microsoft.com/powershell/module';

/** Who people are, and which computers belong to the centre. */
export const commands: Command[] = [
  {
    name: 'Get-ADUser',
    summary: 'See someone’s account: whether it’s on, and whether it’s locked',
    example: 'Get-ADUser dana -Properties LockedOut | Format-List Name, Enabled, LockedOut',
    source: `${learn}/activedirectory/get-aduser`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'Identity', position: 0 },
      { name: 'Properties', aliases: ['Property'] },
      { name: 'Filter' },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.GetADUser',
    run: ({ on, machine, line, get, all }) => {
      const who = (get('Identity') ?? '').replace(/^centre\\/i, '').toLowerCase();
      if (!who) return { text: '', note: 'Say whose account: Get-ADUser elena.' };
      const account = machine.accounts?.[who];
      if (!account) {
        return {
          text: psError({
            from: 'Get-ADUser',
            message: `Cannot find an object with identity: '${who}' under: 'DC=centre,DC=test'.`,
            line,
            about: `ObjectNotFound: (${who}:ADUser) [Get-ADUser], ADIdentityNotFoundException`,
            id: 'ActiveDirectoryCmdlet:Microsoft.ActiveDirectory.Management.ADIdentityNotFoundException,Microsoft.ActiveDirectory.Management.Commands.GetADUser',
          }),
        };
      }
      const extra = all('Properties').map((each) => each.toLowerCase());
      const locked = extra.includes('*') || extra.includes('lockedout');
      const set = extra.includes('*') || extra.includes('passwordlastset');
      const last = account.passwords?.at(-1);
      const bool = (value: boolean) => (value ? 'True' : 'False');
      return {
        objects: {
          items: [
            {
              DistinguishedName: `CN=${account.name},OU=Staff,DC=centre,DC=test`,
              Enabled: bool(account.enabled),
              GivenName: account.name,
              ...(locked && { LockedOut: bool(account.locked) }),
              Name: account.name,
              ObjectClass: 'user',
              ObjectGUID: '4b7e0f52-9c1d-4d0e-8a36-2f5b71c08e94',
              ...(set && last && { PasswordLastSet: when(last) }),
              SamAccountName: who,
              SID: 'S-1-5-21-1004336348-1177238915-682003330-1187',
              Surname: '',
              UserPrincipalName: `${who}@centre.test`,
            },
          ],
        },
        observed: [
          ...(locked
            ? [
                {
                  saw: { topic: 'account.read', on, who, ok: account.enabled && !account.locked },
                  in: ['Enabled', 'LockedOut'],
                },
              ]
            : []),
          ...(set && last
            ? [{ saw: { topic: 'password.set', on, who, at: last }, in: ['PasswordLastSet'] }]
            : []),
        ],
      };
    },
  },
  {
    name: 'Get-ComputerInfo',
    aliases: ['gin'],
    summary: 'See facts about a computer, such as whether it has joined the domain',
    example: 'Get-ComputerInfo CsName, CsDomain, CsPartOfDomain',
    source: `${learn}/microsoft.powershell.management/get-computerinfo`,
    params: [{ name: 'Property', position: 0 }],
    run: ({ on, machine, all }) => {
      const joined = machine.joined !== false;
      const facts: Record<string, string> = {
        CsName: machine.host,
        CsDomain: joined ? 'centre.test' : 'WORKGROUP',
        CsPartOfDomain: joined ? 'True' : 'False',
      };
      const wanted = all('Property').map((each) => each.toLowerCase());
      const shown = Object.keys(facts).filter(
        (name) =>
          wanted.length === 0 ||
          wanted.some((each) =>
            each.endsWith('*')
              ? name.toLowerCase().startsWith(each.slice(0, -1))
              : each === name.toLowerCase(),
          ),
      );
      const saw = { topic: 'computer.domain', on, joined };
      return {
        objects: {
          items: [Object.fromEntries(shown.map((name) => [name, facts[name] ?? '']))],
          ...(wanted.length > 0 && shown.length > 0 && { layout: shown }),
        },
        observed: ['CsDomain', 'CsPartOfDomain'].map((name) => ({ saw, in: [name] })),
        ...((wanted.length === 0 || shown.length < wanted.length) && {
          note: `The real command knows over a hundred facts. This console has ${Object.keys(facts).join(', ')}.`,
        }),
      };
    },
  },
];
