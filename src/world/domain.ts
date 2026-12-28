import type { Machine, World } from '../engine/contract';
import { plugged } from './names';
import { startType } from './service';
import { timeOn } from './trust';

/**
 * Belonging to the centre's domain. A PC signs in to the domain with an account of its own, before
 * it can ask about anybody else's. One set of rules for the sign-in screen, the commands and what
 * happens after the power has been off.
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues
 */

/** The computer that keeps the domain's accounts. */
export function controller(world: World): Machine | undefined {
  return Object.values(world.machines ?? {}).find((each) => each.accounts);
}

/** True when a PC can reach the domain at all, whether or not the domain accepts it. */
export function reachesDomain(world: World, machine: Machine): boolean {
  return machine.joined !== false && plugged(world, machine) && !!controller(world);
}

/** Whether the PC's own account works. It's no when the PC can't ask, too. */
export function isTrusted(world: World, machine: Machine): boolean {
  return reachesDomain(world, machine) && !machine.trustLost;
}

export interface SignIn {
  ok: boolean;
  why?: 'trust' | 'no domain' | 'account';
  saved?: boolean; // let in without asking the domain
  says: string; // word for word, when it's a refusal
}

/**
 * Signing in to Windows. If it can't ask the domain, it lets in anyone who has signed in there
 * before: it saves the last ten.
 * https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/interactive-logon-number-of-previous-logons-to-cache-in-case-domain-controller-is-not-available
 */
export function signIn(world: World, machine: Machine, who: string): SignIn {
  if (!reachesDomain(world, machine)) {
    return machine.signedInBefore?.includes(who)
      ? { ok: true, saved: true, says: 'Welcome' }
      : {
          ok: false,
          why: 'no domain',
          says: 'We can’t sign you in with this credential because your domain isn’t available. Make sure your device is connected to your organization’s network and try again. If you previously signed in on this device with another credential, you can sign in with that credential.',
        };
  }
  if (machine.trustLost) {
    return {
      ok: false,
      why: 'trust',
      says: 'The trust relationship between this workstation and the primary domain failed.',
    };
  }
  const account = controller(world)?.accounts?.[who];
  if (!account?.enabled || account.locked) {
    return {
      ok: false,
      why: 'account',
      says: account?.locked
        ? 'The referenced account is currently locked out and may not be logged on to.'
        : 'Your account has been disabled. Please see your system administrator.',
    };
  }
  return { ok: true, saved: false, says: 'Welcome' };
}

/** The Windows Time service. A PC in a domain gets its time from the domain. */
export const TIME = 'W32Time';

/**
 * Whether the time service puts the clock right as Windows starts. In a domain it accepts a
 * correction of any size.
 * https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings
 */
function corrects(world: World, machine: Machine): boolean {
  // Manual is enough: in a domain, joining it is what starts the service.
  // https://learn.microsoft.com/en-us/troubleshoot/windows-client/active-directory/w32time-not-start-on-workgroup
  return startType(machine, TIME) !== 'Disabled' && isTrusted(world, machine);
}

/** What a PC's clock starts from when nothing kept it going. */
const NEW = '2019-01-01T00:00';

/** What the clock says once the PC has been switched off at the wall, and has started again. */
export function clockAfterPowerCut(world: World, machine: Machine): string {
  if (corrects(world, machine)) return world.now;
  return machine.battery === 'flat' ? NEW : timeOn(world, machine);
}
