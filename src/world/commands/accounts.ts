import type { Command, Output, Seen } from '../command';
import { unlock } from '../lockout';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';
import { expired, LONGEST, sidOf } from '../signin';

const learn = 'https://learn.microsoft.com/powershell/module';

/** Who people are, and which computers belong to the centre. */
export const commands: Command[] = [
  {
    name: 'Get-ADUser',
    summary: 'See an account: whether it’s on, or locked, or its password has expired',
    example:
      'Get-ADUser dana -Properties LockedOut, PasswordExpired | Format-List Enabled, LockedOut, PasswordExpired',
    source: `${learn}/activedirectory/get-aduser`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'Identity', position: 0 },
      {
        name: 'Properties',
        aliases: ['Property'],
        values: ['LockedOut', 'PasswordExpired', 'PasswordLastSet', 'PasswordNeverExpires'],
      },
      { name: 'Filter' },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.GetADUser',
    run: ({ world, on, machine, line, get, all }) => {
      const who = named(get('Identity'));
      if (!who) return { text: '', note: 'Say whose account: Get-ADUser elena.' };
      const account = machine.accounts?.[who];
      if (!account) return noObject('Get-ADUser', who, line);
      const extra = all('Properties').map((each) => each.toLowerCase());
      const wants = (name: string) => extra.includes('*') || extra.includes(name);
      const [changed] = account.passwords ?? [];
      const dated = wants('passwordlastset') && changed;
      const seen: Seen[] = [];
      if (wants('lockedout')) {
        const ok = account.enabled && !account.locked;
        seen.push({
          saw: { topic: 'account.read', on, who, ok },
          in: ['Enabled', 'LockedOut'],
        });
      }
      if (dated) {
        // A week is what “new” means here.
        const days = (Date.parse(`${world.now}Z`) - Date.parse(`${changed}Z`)) / 86_400_000;
        seen.push({
          saw: { topic: 'password.read', on, who, recent: days < 7 },
          in: ['PasswordLastSet'],
        });
      }
      const old = expired(world, account);
      if (wants('passwordexpired')) {
        seen.push({
          saw: { topic: 'password.expired', on, who, expired: old },
          in: ['PasswordExpired'],
        });
      }
      return {
        objects: {
          items: [
            {
              DistinguishedName: `CN=${account.name},OU=Staff,DC=centre,DC=test`,
              Enabled: bool(account.enabled),
              GivenName: account.name,
              ...(wants('lockedout') && { LockedOut: bool(account.locked) }),
              Name: account.name,
              ObjectClass: 'user',
              ObjectGUID: '4b7e0f52-9c1d-4d0e-8a36-2f5b71c08e94',
              ...(wants('passwordexpired') && { PasswordExpired: bool(old) }),
              ...(dated && { PasswordLastSet: when(changed) }),
              ...(wants('passwordneverexpires') && {
                PasswordNeverExpires: bool(!!account.forever),
              }),
              SamAccountName: who,
              SID: sidOf(who),
              Surname: '',
              UserPrincipalName: `${who}@centre.test`,
            },
          ],
        },
        observed: seen,
      };
    },
  },
  {
    name: 'Search-ADAccount',
    summary: 'List the accounts that are locked, or whose password has expired',
    example: 'Search-ADAccount -LockedOut | Format-Table Name, LockedOut',
    source: `${learn}/activedirectory/search-adaccount`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'LockedOut', isSwitch: true },
      { name: 'PasswordExpired', isSwitch: true },
      { name: 'UsersOnly', isSwitch: true },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.SearchADAccount',
    run: ({ world, on, machine, has }) => {
      const old = has('PasswordExpired');
      if (!old && !has('LockedOut')) {
        return { text: '', note: 'This console looks for -LockedOut or -PasswordExpired.' };
      }
      const found = Object.entries(machine.accounts ?? {}).filter(([, account]) =>
        old ? expired(world, account) : account.locked,
      );
      return {
        objects: {
          items: found.map(([who, account]) => ({
            DistinguishedName: `CN=${account.name},OU=Staff,DC=centre,DC=test`,
            Enabled: bool(account.enabled),
            LockedOut: bool(account.locked),
            Name: account.name,
            ObjectClass: 'user',
            SamAccountName: who,
            UserPrincipalName: `${who}@centre.test`,
          })),
        },
        observed: found.map(([who]) =>
          old
            ? { topic: 'password.expired', on, who, expired: true }
            : { topic: 'account.read', on, who, ok: false },
        ),
        ...(found.length === 0 && {
          note: old
            ? 'No output means nobody’s password has expired.'
            : 'No output means nobody is locked out.',
        }),
      };
    },
  },
  {
    name: 'Unlock-ADAccount',
    summary: 'Unlock an account. It doesn’t stop whatever locked it',
    example: 'Unlock-ADAccount priya',
    source: `${learn}/activedirectory/unlock-adaccount`,
    on: (machine) => !!machine.accounts,
    params: [{ name: 'Identity', position: 0 }],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.UnlockADAccount',
    run: ({ machine, line, get }) => {
      const who = named(get('Identity'));
      const account = machine.accounts?.[who];
      if (!account) return noObject('Unlock-ADAccount', who, line);
      // Unlocking an account that's open does nothing, and prints nothing either.
      if (!account.locked) return { text: '' };
      return { text: '', note: 'Half an hour goes by.', change: (draft) => unlock(draft, who) };
    },
  },
  {
    name: 'Set-ADAccountPassword',
    summary: 'Give someone a new password. -Reset doesn’t ask for the old one',
    example:
      'Set-ADAccountPassword -Identity elena -Reset -NewPassword (Read-Host "New password" -AsSecureString)',
    source: `${learn}/activedirectory/set-adaccountpassword`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'Identity', position: 0 },
      { name: 'Reset', isSwitch: true },
      { name: 'NewPassword' },
      { name: 'OldPassword' },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.SetADAccountPassword',
    run: ({ on, machine, line, get, has }) => {
      const who = named(get('Identity'));
      if (!machine.accounts?.[who]) return noObject('Set-ADAccountPassword', who, line);
      if (!has('Reset')) return { text: '', note: 'Without -Reset it needs the old password too.' };
      if (!get('NewPassword')) {
        return {
          text: '',
          note: 'With -Reset it needs the new one too: -NewPassword (Read-Host "New password" -AsSecureString). That asks for it, so it isn’t left behind in what you typed.',
        };
      }
      return {
        text: '',
        note: 'It asked for the new password.',
        change: (draft) => {
          const domain = draft.machines?.[on];
          const account = domain?.accounts?.[who];
          if (!account) return;
          account.passwords = [draft.now, ...(account.passwords ?? [])];
          domain.noted = [{ at: draft.now, id: 4724, who, by: 'support' }, ...(domain.noted ?? [])];
        },
      };
    },
  },
  {
    name: 'Get-ADDefaultDomainPasswordPolicy',
    summary: 'See the domain’s rules for passwords, and for locking accounts',
    example: 'Get-ADDefaultDomainPasswordPolicy',
    source: `${learn}/activedirectory/get-addefaultdomainpasswordpolicy`,
    on: (machine) => !!machine.lockout,
    params: [{ name: 'Identity' }],
    run: ({ on, machine }) => {
      const { threshold = 0, minutes = 0 } = machine.lockout ?? {};
      return {
        objects: {
          items: [
            {
              ComplexityEnabled: 'True',
              DistinguishedName: 'DC=centre,DC=test',
              LockoutDuration: '08:00:00',
              LockoutObservationWindow: `00:${String(minutes).padStart(2, '0')}:00`,
              LockoutThreshold: String(threshold),
              MaxPasswordAge: `${LONGEST}.00:00:00`,
              MinPasswordAge: '1.00:00:00',
              MinPasswordLength: '14',
              objectClass: '{domainDNS}',
              objectGuid: '9d3b60a1-27fe-4c85-8b12-6ae0f4d7c953',
              PasswordHistoryCount: '24',
              ReversibleEncryptionEnabled: 'False',
            },
          ],
        },
        observed: [
          {
            saw: { topic: 'lockout.rule', on, threshold },
            in: ['LockoutThreshold'],
          },
        ],
      };
    },
  },
  {
    name: 'Set-ADDefaultDomainPasswordPolicy',
    summary: 'Change the domain’s rules for passwords, for everyone in it',
    example: 'Set-ADDefaultDomainPasswordPolicy -Identity centre.test -LockoutThreshold 10',
    source: `${learn}/activedirectory/set-addefaultdomainpasswordpolicy`,
    on: (machine) => !!machine.lockout,
    params: [{ name: 'Identity', position: 0 }, { name: 'LockoutThreshold' }],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.SetADDefaultDomainPasswordPolicy',
    run: ({ on, get }) => {
      const to = get('LockoutThreshold') ?? '';
      if (!get('Identity')) return { text: '', note: 'Say which domain: -Identity centre.test.' };
      if (!/^\d+$/.test(to)) {
        return { text: '', note: 'This console changes only -LockoutThreshold, to a number.' };
      }
      return {
        text: '',
        change: (draft) => {
          const rule = draft.machines?.[on]?.lockout;
          if (rule) rule.threshold = Number(to);
        },
      };
    },
  },
  {
    name: 'Get-ADComputer',
    summary: 'See a computer’s entry in the domain, and where it’s filed',
    example: 'Get-ADComputer LT-DANA',
    source: `${learn}/activedirectory/get-adcomputer`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'Identity', position: 0 },
      { name: 'Properties', aliases: ['Property'] },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.GetADComputer',
    run: ({ world, line, get }) => {
      const asked = (get('Identity') ?? '').replace(/\$$/, '').toLowerCase();
      if (!asked) return { text: '', note: 'Say which computer: Get-ADComputer LT-DANA.' };
      const [key, machine] =
        Object.entries(world.machines ?? {}).find(
          ([, { host, joined }]) => host.toLowerCase() === asked && joined !== false,
        ) ?? [];
      if (!machine) return noObject('Get-ADComputer', asked, line);
      const { host, unit } = machine;
      return {
        objects: {
          items: [
            {
              DistinguishedName: filed(host, unit),
              DNSHostName: `${host}.centre.test`,
              Enabled: 'True',
              Name: host,
              ObjectClass: 'computer',
              ObjectGUID: 'e15c8a37-0d42-4f7b-9a6e-c3b8d10f5e72',
              SamAccountName: `${host}$`,
              SID: sidOf(host.toLowerCase()),
              UserPrincipalName: '',
            },
          ],
        },
        observed: unit
          ? [
              {
                saw: { topic: 'computer.filed', computer: key ?? '', unit },
                in: ['DistinguishedName'],
                text: `OU=${unit}`,
              },
            ]
          : [],
      };
    },
  },
  {
    name: 'Move-ADObject',
    summary: 'File a computer or a person somewhere else in the domain',
    example:
      'Move-ADObject -Identity "CN=LT-DANA,OU=Staff laptops,DC=centre,DC=test" -TargetPath "OU=Teaching PCs,DC=centre,DC=test"',
    source: `${learn}/activedirectory/move-adobject`,
    on: (machine) => !!machine.accounts,
    params: [
      { name: 'Identity', position: 0 },
      { name: 'TargetPath', position: 1 },
    ],
    errorId: 'Microsoft.ActiveDirectory.Management.Commands.MoveADObject',
    run: ({ world, line, get, all }) => {
      const identity = all('Identity').join(',');
      const [, unit = ''] =
        /^OU=([^,]+),DC=centre,DC=test$/i.exec(all('TargetPath').join(',')) ?? [];
      const [key] =
        Object.entries(world.machines ?? {}).find(
          ([, each]) => filed(each.host, each.unit).toLowerCase() === identity.toLowerCase(),
        ) ?? [];
      if (!key) return noObject('Move-ADObject', get('Identity') ?? '', line);
      const to = Object.keys(world.units ?? {}).find(
        (each) => each.toLowerCase() === unit.toLowerCase(),
      );
      if (!to) {
        return {
          text: '',
          note: `-TargetPath has to be one of these: ${Object.keys(world.units ?? {})
            .map((each) => `"OU=${each},DC=centre,DC=test"`)
            .join(', ')}.`,
        };
      }
      return {
        text: '',
        change: (draft) => {
          const moved = draft.machines?.[key];
          if (!moved) return;
          moved.rules ??= moved.unit ?? to; // the computer keeps its rules until it restarts
          moved.unit = to;
        },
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

const bool = (value: boolean) => (value ? 'True' : 'False');

/** A person as they're typed, with or without the domain in front. */
function named(typed = ''): string {
  return typed.replace(/^centre\\/i, '').toLowerCase();
}

/** Where the domain files a computer, written the way it writes it. */
function filed(host: string, unit: string | undefined): string {
  return `CN=${host},${unit ? `OU=${unit}` : 'CN=Computers'},DC=centre,DC=test`;
}

function noObject(from: string, asked: string, line: string): Output {
  const [verb = '', noun = ''] = from.split('-');
  const missing = 'Microsoft.ActiveDirectory.Management.ADIdentityNotFoundException';
  return {
    text: psError({
      from,
      message: `Cannot find an object with identity: '${asked}' under: 'DC=centre,DC=test'.`,
      line,
      about: `ObjectNotFound: (${asked}:${noun}) [${from}], ADIdentityNotFoundException`,
      id: `ActiveDirectoryCmdlet:${missing},Microsoft.ActiveDirectory.Management.Commands.${verb}${noun}`,
    }),
  };
}
