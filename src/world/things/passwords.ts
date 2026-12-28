import type { Machine, Row, World } from '../../engine/contract';
import { account, behind, locks } from '../passwords';
import type { Thing } from '../thing';

/**
 * The places a person's password is kept, apart from the ones a console shows.
 *
 * Look: 'caller/files' opens the shared folder, 'caller/credentials' is Credential Manager,
 * 'caller/phone' is that person's phone, 'mail01/phone log' is what phones asked the mail server,
 * and 'dc01/later/priya' is the account an hour from now.
 * Set: 'phone/priya' has a password.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [on = '', what, who = ''] = at.split('/');
    const machine = world.machines?.[on];
    if (!machine) return undefined;
    if (what === 'files' && machine.user) return files(world, on, machine, machine.user);
    if (what === 'credentials') return credentials(world, on, machine);
    if (what === 'phone' && machine.user) return phone(world, machine.user);
    if (what === 'phone log') return phoneLog(world, on, machine);
    if (what === 'later') return later(world, on, who);
    return undefined;
  },

  set: (world, { thing: named, control }) => {
    const [, who = ''] = /^phone\/(.+)$/.exec(named) ?? [];
    if (!world.phones?.[who] || control !== 'password') return undefined;
    const name = account(world, who)?.name ?? who;
    return {
      says: {
        where: `${name}’s phone, in the settings for its mail account`,
        does: 'have her type the password she uses now',
      },
      show: { as: 'document', title: `${name}’s phone`, rows: [['Mail password', 'Changed']] },
      change: (draft) => {
        const theirs = draft.phones?.[who];
        if (theirs) theirs.since = draft.now;
      },
    };
  },
};

/** The two refusals are Windows' own words for errors 1909 and 1326. */
function files(world: World, on: string, machine: Machine, who: string) {
  const saved = machine.savedPasswords?.find((each) => each.target === 'files01');
  const says = account(world, who)?.locked
    ? 'The referenced account is currently locked out and may not be logged on to.'
    : saved && behind(world, who, saved.since) > 0
      ? 'The user name or password is incorrect.'
      : undefined;
  return {
    show: {
      as: 'document' as const,
      title: `${machine.label}: \\\\files01\\Courses`,
      rows: [
        says ? ['Windows says', says] : ['Opens', 'Exam practice, Templates, Term plans'],
      ] satisfies Row[],
    },
    observed: [{ topic: 'files.opened', on, ok: !says }],
  };
}

function credentials(world: World, on: string, { label, savedPasswords = [] }: Machine) {
  return {
    show: {
      as: 'document' as const,
      title: `${label}: Control Panel > Credential Manager > Windows Credentials`,
      rows: savedPasswords.length
        ? savedPasswords.map(
            ({ target, who, since }): Row => [
              target,
              `User name CENTRE\\${who}. Modified ${since.slice(0, 10)}`,
            ],
          )
        : [['Windows Credentials', 'None'] satisfies Row],
    },
    observed: savedPasswords.map(({ target, who, since }) => ({
      topic: 'saved.read',
      on,
      target,
      who,
      old: behind(world, who, since) > 0,
    })),
  };
}

function phone(world: World, who: string) {
  const theirs = world.phones?.[who];
  if (!theirs) return undefined;
  const { name = who, passwords = [], locked, lockouts = [] } = account(world, who) ?? {};
  const old = behind(world, who, theirs.since) > 0;
  const stopped = passwords.find((set) => set > theirs.since) ?? '';
  const rows: Row[] = old
    ? [
        ['New mail', `None since ${day(stopped)}`],
        ['When she opens Mail', 'It asks for her password'],
      ]
    : [
        ['New mail', 'Came in today'],
        [
          'When she opens Mail',
          locked
            ? `It has asked for her password since ${lockouts.at(-1)?.at.slice(11, 16)}`
            : 'Her mail is there',
        ],
      ];
  return {
    show: { as: 'document' as const, title: `${name}’s ${theirs.kind}`, rows },
    observed: [{ topic: 'phone.read', who, old }],
  };
}

/**
 * Phones ask for mail over HTTPS, with who and what they are in the address. 200 let them in, and 401
 * turned them away.
 * https://learn.microsoft.com/en-us/archive/blogs/praveenkumar/how-to-use-logparser-to-analyze-iis-logs-wrt-activesync-troubleshooting
 */
function phoneLog(world: World, on: string, { label }: Machine) {
  const tries = lastTries(world.now);
  const rows = Object.entries(world.phones ?? {}).map(([who, { kind, since }]): Row => {
    const { locked, lockouts = [] } = account(world, who) ?? {};
    const old = behind(world, who, since) > 0;
    const lockedAt = lockouts.at(-1)?.at ?? '';
    const lately = tries.filter((at) => at > since);
    return [
      `User=${who}  DeviceType=${kind}`,
      (lately.length ? lately : [world.now])
        .map((at) => `${at.slice(11, 16)}: ${old || (locked && at > lockedAt) ? '401' : '200'}`)
        .join(', '),
    ];
  });
  return {
    show: { as: 'document' as const, title: `${label}: its web log, phones only`, rows },
    observed: Object.entries(world.phones ?? {}).map(([who, { since }]) => ({
      topic: 'phone.logged',
      on,
      who,
      old: behind(world, who, since) > 0,
    })),
  };
}

function later(world: World, on: string, who: string) {
  const theirs = account(world, who);
  if (!theirs) return undefined;
  const again = locks(world, who);
  const ok = !theirs.locked && !again;
  const rows: Row[] = ok
    ? [['LockedOut', 'False']]
    : theirs.locked
      ? [['LockedOut', 'True. Nobody has unlocked it']]
      : [
          ['LockedOut', 'True, again'],
          ['Caller Computer Name', again?.from ?? ''],
        ];
  return {
    show: { as: 'document' as const, title: `${theirs.name}’s account, an hour later`, rows },
    observed: [{ topic: 'account.later', on, who, ok }],
  };
}

/** A phone asks every five minutes. These are its last four tries. */
function lastTries(now: string): string[] {
  const last = Math.floor(Date.parse(`${now.slice(0, 16)}:00Z`) / 300_000);
  return [1, 2, 3, 4].map((back) => new Date((last - back) * 300_000).toISOString().slice(0, 16));
}

function day(time: string): string {
  return new Date(`${time.slice(0, 16)}:00Z`).toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
