import type { Account, World } from '../engine/contract';
import { controller } from './signin';

/**
 * An account that keeps locking. Something keeps signing in with a password that isn't right any
 * more. Everything that could be doing it is looked at here, once.
 */

/** Something that's still using a password that's too old, and the computer the domain hears it from. */
export interface Source {
  from: string; // the computer's name, as the lockout event gives it
  how: 'session' | 'saved' | 'phone';
}

/**
 * How many times the password has changed since something was told it.
 *
 * None: it's right. One or two: it's refused, but a domain controller doesn't count it, because
 * people often type a password they've just stopped using. Three or more: it counts, and enough of
 * them lock the account.
 * https://learn.microsoft.com/en-us/archive/blogs/instan/why-doesnt-a-user-get-locked-out-after-a-number-of-invalid-password-attempts-greater-than-the-domain-account-lockout-policy
 */
export function behind(account: Account | undefined, since: string): number {
  return (account?.passwords ?? []).filter((set) => set > since).length;
}

/** Everything that's locking someone out. */
export function sources(world: World, who: string): Source[] {
  const account = controller(world)?.accounts?.[who];
  const counts = (since: string) => behind(account, since) >= 3;
  return Object.values(world.machines ?? {}).flatMap((machine): Source[] => {
    const { host: from, sessions = [], saved = [], phones = [] } = machine;
    return [
      ...sessions
        .filter((each) => each.who === who && counts(each.since))
        .map(() => ({ from, how: 'session' as const })),
      ...saved
        .filter((each) => each.who === who && counts(each.since))
        .map(() => ({ from, how: 'saved' as const })),
      // The mail server checks a phone's password for it, so the domain only hears the server.
      ...phones
        .filter((each) => each.who === who && counts(each.since))
        .map(() => ({ from, how: 'phone' as const })),
    ];
  });
}

/** Locks someone out if anything still would, and writes it down, so the log can't disagree. */
export function tries(draft: World, who: string, at: string) {
  const domain = controller(draft);
  const account = domain?.accounts?.[who];
  const [source] = sources(draft, who);
  if (!domain || !account || !source || domain.lockout?.threshold === 0) return;
  account.locked = true;
  domain.noted = [{ at, id: 4740, who, from: source.from }, ...(domain.noted ?? [])];
}

/** Unlocks an account, and lets half an hour go by. Whatever was still trying has tried again. */
export function unlock(draft: World, who: string) {
  const domain = controller(draft);
  const account = domain?.accounts?.[who];
  if (!domain || !account?.locked) return;
  account.locked = false;
  domain.noted = [{ at: draft.now, id: 4767, who, by: 'support' }, ...(domain.noted ?? [])];
  tries(draft, who, later(draft.now, 11));
  draft.now = later(draft.now, 30);
}

/** Some minutes after a time. */
export function later(time: string, minutes: number): string {
  const then = new Date(`${time.length === 16 ? `${time}:00` : time}Z`);
  then.setUTCMinutes(then.getUTCMinutes() + minutes);
  return then.toISOString().slice(0, time.length);
}
