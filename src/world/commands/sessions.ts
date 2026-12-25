import type { Machine, World } from '../../engine/contract';
import type { Command } from '../command';
import { later } from '../lockout';
import { when } from '../powershell/format';

const windows = 'https://learn.microsoft.com/windows-server/administration/windows-commands';

/** Who's signed in to a computer, and the passwords it keeps for them. */
export const commands: Command[] = [
  {
    name: 'quser',
    summary: 'See who’s signed in to a computer. Disc means they left without signing out',
    example: 'quser /server:RM12-TEACH',
    source: `${windows}/quser`,
    on: hasSessions,
    run: ({ world, on, words }) => {
      const { key, machine, name } = target(world, on, words);
      if (!machine) return { text: '', note: `There’s no computer called ${name} here.` };
      const who = words.find((word) => !word.startsWith('/'))?.toLowerCase();
      const sessions = (machine.sessions ?? []).filter((each) => !who || each.who === who);
      const people = Object.keys(
        Object.values(world.machines ?? {}).find((each) => each.accounts)?.accounts ?? {},
      );
      const observed = people
        .filter((each) => !who || each === who)
        .map((each) => {
          const session = sessions.find((one) => one.who === each);
          return {
            topic: 'session.read',
            on: key,
            who: each,
            present: !!session,
            ...(session && { left: !!session.left }),
          };
        });
      if (sessions.length === 0) return { text: `No User exists for ${who ?? '*'}`, observed };
      return {
        text: [
          ' USERNAME              SESSIONNAME        ID  STATE   IDLE TIME  LOGON TIME',
          ...sessions.map(({ id, who: name, since, left }) =>
            [
              ` ${name.padEnd(22)}`,
              (left ? '' : 'console').padEnd(18),
              String(id).padStart(3),
              '  ',
              (left ? 'Disc' : 'Active').padEnd(8),
              (left ? idle(left, world.now) : 'none').padStart(9),
              '  ',
              when(since).replace(/:\d\d (?=[AP]M)/, ' '),
            ].join(''),
          ),
        ].join('\n'),
        observed,
      };
    },
  },
  {
    name: 'logoff',
    summary: 'Sign someone out of a computer, by the ID that quser shows. Unsaved work is lost',
    example: 'logoff 4 /server:RM12-TEACH',
    source: `${windows}/logoff`,
    on: hasSessions,
    run: ({ world, on, words }) => {
      const { key, machine, name } = target(world, on, words);
      if (!machine) return { text: '', note: `There’s no computer called ${name} here.` };
      const id = words.find((word) => !word.startsWith('/'));
      if (!id) return { text: '', note: 'Say which session, by the ID that quser shows.' };
      const session = machine.sessions?.find((each) => String(each.id) === id);
      if (!session) return { text: '', note: `${machine.label} has no session ${id}.` };
      if (!session.left) {
        return {
          text: '',
          note: `That’s ${session.who}, who is using the PC right now. logoff can’t end the session at the PC’s own screen.`,
        };
      }
      return {
        text: '',
        change: (draft) => {
          const changed = draft.machines?.[key];
          if (changed?.sessions) {
            changed.sessions = changed.sessions.filter((each) => String(each.id) !== id);
          }
        },
      };
    },
  },
  {
    name: 'cmdkey',
    summary: 'See the passwords saved for the person who’s signed in, or delete one',
    example: 'cmdkey /list',
    source: `${windows}/cmdkey`,
    run: ({ world, on, machine, words }) => {
      const option = (name: string) =>
        words
          .find((word) => word.toLowerCase().startsWith(`/${name}`))
          ?.slice(name.length + 1)
          .replace(/^:/, '');
      const saved = machine.saved ?? [];
      if (option('list') !== undefined) {
        const shown = saved.filter((each) => !option('list') || each.for === option('list'));
        return {
          text: [
            ...['', 'Currently stored credentials:', ''],
            ...(shown.length === 0 ? ['* NONE *'] : []),
            ...shown.flatMap((each) => [
              `    Target: Domain:target=${each.for}`,
              '    Type: Domain Password',
              `    User: CENTRE\\${each.who}`,
              '',
            ]),
          ].join('\n'),
          observed: passwordsSeen(on, machine),
        };
      }
      const old = option('delete');
      if (old !== undefined) {
        const there = saved.some((each) => each.for.toLowerCase() === old.toLowerCase());
        if (!there) return { text: '\nCMDKEY: Element not found.' };
        return {
          text: '\nCMDKEY: Credential deleted successfully.',
          change: forget(on, old),
        };
      }
      const added = option('add');
      if (added) {
        const who = (option('user') ?? '').replace(/^centre\\/i, '').toLowerCase();
        if (!who) return { text: '', note: 'Say whose password it is, with /user:CENTRE\\priya.' };
        return {
          text: '\nCMDKEY: Credential added successfully.',
          note: 'It asked for the password first. The one that’s right today went in.',
          change: (draft) => {
            forget(on, added)(draft);
            const changed = draft.machines?.[on];
            changed?.saved?.push({ for: added, who, since: later(world.now, 0) });
          },
        };
      }
      return { text: '', note: 'This console knows /list, /add and /delete.' };
    },
  },
];

export function passwordsSeen(on: string, machine: Machine) {
  const saved = machine.saved ?? [];
  return saved.length === 0
    ? [{ topic: 'passwords.read', on, any: false }]
    : saved.map((each) => ({ topic: 'passwords.read', on, any: true, for: each.for }));
}

function forget(on: string, server: string) {
  return (draft: World) => {
    const machine = draft.machines?.[on];
    if (!machine) return;
    machine.saved = (machine.saved ?? []).filter(
      (each) => each.for.toLowerCase() !== server.toLowerCase(),
    );
  };
}

function hasSessions(_: Machine, world: World): boolean {
  return Object.values(world.machines ?? {}).some((each) => each.sessions);
}

/** The computer after /server:, or this one. */
function target(world: World, on: string, words: string[]) {
  const [, name] =
    /^\/server:(.+)$/i.exec(words.find((word) => /^\/server/i.test(word)) ?? '') ?? [];
  const wanted = name?.toLowerCase().replace(/\.centre\.test$/, '');
  const [key = '', machine] =
    Object.entries(world.machines ?? {}).find(([each, { host }]) =>
      wanted ? host.toLowerCase() === wanted : each === on,
    ) ?? [];
  return { key, machine, name };
}

/** Days, then hours and minutes, since someone left: 2+01:12. */
function idle(left: string, now: string): string {
  const minutes = Math.floor(
    (Date.parse(`${now}Z`) - Date.parse(`${left.slice(0, 16)}Z`)) / 60_000,
  );
  const days = Math.floor(minutes / 1440);
  const clock = `${Math.floor((minutes % 1440) / 60)}:${String(minutes % 60).padStart(2, '0')}`;
  return days > 0 ? `${days}+${clock.padStart(5, '0')}` : clock;
}
