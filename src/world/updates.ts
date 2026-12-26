import type { Machine, Update } from '../engine/contract';

/** What's been installed on a computer, and what's still waiting for a restart. */

/**
 * Where Windows notes that it needs a restart. The key is there only while it does.
 * https://devblogs.microsoft.com/scripting/determine-pending-reboot-statuspowershell-style-part-1/
 */
export const PENDING =
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending';

/** The updates that are really in use, newest first. */
export function inPlace(machine: Machine): Update[] {
  return (machine.updates ?? []).filter((each) => !each.unfinished);
}

const RollupFix = /RollupFix~.*~(26100\.\d+)/;

/**
 * The ones Windows lists. Each month's own update has every earlier one in it, so only the newest of
 * those shows. When it comes off, the one before it is there again.
 */
export function listed(machine: Machine): Update[] {
  const newest = inPlace(machine).find(({ pack }) => RollupFix.test(pack));
  return (machine.updates ?? []).filter((each) => !RollupFix.test(each.pack) || each === newest);
}

/** The updates that go in or come off at the next restart. */
export function waiting(machine: Machine): Update[] {
  return (machine.updates ?? []).filter((each) => each.unfinished || each.leaving);
}

/** A restart puts in what was waiting, and takes off what was leaving. */
export function finish(machine: Machine, now: string) {
  if (!machine.updates) return;
  machine.restarted = now;
  machine.updates = machine.updates
    .filter((each) => !each.leaving)
    .map(({ unfinished, ...each }) => (unfinished ? { ...each, at: now } : each));
}

/** What Windows calls its own version, by the big update that's in place: 10.0.26100.59117. */
export function build(machine: Machine): string {
  const found = inPlace(machine)
    .map(({ pack }) => RollupFix.exec(pack)?.[1])
    .find(Boolean);
  return `10.0.${found ?? '26100.1742'}`;
}
