import type { Account, World } from '../engine/contract';
import { controller } from './domain';

/**
 * Everywhere somebody's password is kept, and what happens to their account when one of those places
 * has an old one. One set of rules for the logs, the commands and the phone.
 */

/** Somewhere that goes on signing in as a person by itself. */
export interface Place {
  what: 'session' | 'saved' | 'phone';
  from: string; // the computer that passes the password on, which is the one the log names
  since: string; // when it was given the password it has
}

export function account(world: World, who: string): Account | undefined {
  return controller(world)?.accounts?.[who];
}

/** How many passwords ago this was. 0 is the one they have now. */
export function behind(world: World, who: string, since: string): number {
  return (account(world, who)?.passwords ?? []).filter((set) => set > since).length;
}

/** Which password a place has. The domain refuses a recent one too, but only counts an old one. */
export function has(world: World, who: string, since: string): 'new' | 'recent' | 'old' {
  const count = behind(world, who, since);
  return count === 0 ? 'new' : count > 2 ? 'old' : 'recent';
}

export function places(world: World, who: string): Place[] {
  const machines = Object.values(world.machines ?? {});
  const phone = world.phones?.[who];
  // A phone never talks to the domain. It gives its password to the mail server, which asks.
  const mail = machines.find(({ host }) => host === 'MAIL01');
  return [
    ...machines.flatMap(({ host, sessions = [], savedPasswords = [] }) => [
      ...sessions
        .filter((each) => each.who === who)
        .map(({ since }) => ({ what: 'session' as const, from: host, since })),
      ...savedPasswords
        .filter((each) => each.who === who)
        .map(({ since }) => ({ what: 'saved' as const, from: host, since })),
    ]),
    ...(phone && mail ? [{ what: 'phone' as const, from: mail.host, since: phone.since }] : []),
  ];
}

/**
 * The place that locks an account, if any does. A domain controller refuses the last two passwords
 * someone had but doesn't count them, so it takes one that's older.
 * https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc780271(v=ws.10)
 */
export function locks(world: World, who: string): Place | undefined {
  if (controller(world)?.locksAfter === 0) return undefined;
  return places(world, who).find(({ since }) => has(world, who, since) === 'old');
}

/** For setting up a ticket: the account is locked now, by whatever has an old password. */
export function lockOut(world: World, who: string, ...times: string[]) {
  const from = locks(world, who)?.from;
  const theirs = account(world, who);
  if (!from || !theirs) throw new Error(`Nothing would lock ${who} out`);
  theirs.locked = true;
  theirs.lockouts = times.map((at) => ({ at, from }));
}
