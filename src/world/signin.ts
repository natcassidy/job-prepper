import type { Account, Machine, World } from '../engine/contract';

/**
 * Signing in to a computer that belongs to the centre. The message on the screen, the tests and the
 * logs all come from here, so they can't disagree about what's refusing.
 */

/** True when its network cable goes somewhere. */
export function plugged(world: World, machine: Machine): boolean {
  return !machine.socket || !!world.sockets?.[machine.socket]?.live;
}

/** The number Windows knows someone by. The same person always has the same one. */
export function sidOf(who: string): string {
  const own = [...who].reduce((sum, letter) => sum + letter.charCodeAt(0), 1100);
  return `S-1-5-21-2071553389-1463029873-804410526-${own}`;
}

/** The domain controller, which knows everyone's account. */
export function controller(world: World): Machine | undefined {
  return Object.values(world.machines ?? {}).find((each) => each.accounts);
}

/** How many days the domain lets a password live. */
export const LONGEST = 120;

/** True when an account's password is too old. It stops working at its next sign-in, not before. */
export function expired(world: World, account: Account): boolean {
  const [set] = account.passwords ?? [];
  if (!set || account.forever) return false;
  return (Date.parse(`${world.now}Z`) - Date.parse(`${set}Z`)) / 86_400_000 >= LONGEST;
}

/** True when a computer can get to the domain controller. */
export function findsDomain(world: World, machine: Machine): boolean {
  return !!controller(world) && !machine.away && plugged(world, machine);
}

export interface Refusal {
  why: 'no domain' | 'no trust' | 'disabled' | 'locked' | 'not allowed';
  says: string;
}

/**
 * What Windows 11 puts on the screen.
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/remote/remote-desktop-cannot-verify-identity-connecting-remote-machine
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues
 * https://learn.microsoft.com/en-us/windows/win32/debug/system-error-codes--1700-3999-
 */
export const refusals: Record<Refusal['why'], string> = {
  'no domain':
    'We can’t sign you in with this credential because your domain isn’t available. Make sure your device is connected to your organization’s network and try again. If you previously signed in on this device with another credential, you can sign in with that credential.',
  'no trust': 'The trust relationship between this workstation and the primary domain failed.',
  disabled: 'This user can’t sign in because this account is currently disabled.',
  locked: 'The referenced account is currently locked out and may not be logged on to.',
  'not allowed':
    'The sign-in method you’re trying to use isn’t allowed. For more info, contact your network administrator.',
};

/**
 * Why someone can't sign in to a computer. Nothing means they can.
 *
 * Without the domain, Windows lets in people it remembers. It keeps the last ten unless it's told
 * otherwise. The computer's own rules come last, and apply to them as well.
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/user-profiles-and-logon/cached-domain-logon-information
 */
export function whyRefused(world: World, machine: Machine, who: string): Refusal | undefined {
  const refuse = (why: Refusal['why']) => ({ why, says: refusals[why] });
  if (!findsDomain(world, machine)) {
    if (!machine.remembers?.includes(who)) return refuse('no domain');
  } else {
    if (machine.untrusted) return refuse('no trust');
    const account = controller(world)?.accounts?.[who];
    if (!account?.enabled) return refuse('disabled');
    if (account.locked) return refuse('locked');
  }
  return mayUse(world, machine, who) ? undefined : refuse('not allowed');
}

/** What Windows starts with, for a computer the domain sets no rule for. */
const windowsOwn = ['Administrators', 'Backup Operators', 'Users'];

/** Who a computer's own rules let sign in at its keyboard. */
export function letsSignIn(world: World, machine: Machine): string[] {
  return world.units?.[machine.rules ?? machine.unit ?? '']?.signIn ?? windowsOwn;
}

/** Everyone in the domain counts as one of a joined computer's Users. */
function mayUse(world: World, machine: Machine, who: string): boolean {
  const lets = letsSignIn(world, machine);
  return lets.includes('Users') || !!machine.admins?.includes(who);
}
