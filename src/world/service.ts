import type { Machine, StartFailure, World } from '../engine/contract';
import { DATABASE } from './names';
import { controller, expired } from './signin';
import { inPlace, waiting } from './updates';

/** How a service starts when the computer does. */
export function startType(machine: Machine, name: string) {
  return machine.startup?.[name] ?? 'Automatic';
}

/** What keeps a service from running, if it were started now. Nothing means that it starts. */
export function wontStart(world: World, on: string, name: string): StartFailure | undefined {
  const machine = world.machines?.[on];
  const own = machine?.runsAs?.[name];
  if (!machine || !own) return undefined;
  const account = controller(world)?.accounts?.[own.who];
  if (account && (account.passwords?.[0] ?? '') > own.since) return 'wrong password';
  if (account && expired(world, account)) return 'expired';
  if (machine.updates?.some((each) => each.breaks === name && !each.unfinished)) return 'crash';
  return waiting(machine).length > 0 ? 'waiting' : undefined;
}

/** Starts a service, or starts it again. Each one reads its settings as it starts. */
export function startService(draft: World, on: string, name: string) {
  const machine = draft.machines?.[on];
  if (!machine?.services || startType(machine, name) === 'Disabled') return;
  const failed = wontStart(draft, on, name);
  machine.services[name] = failed ? 'Stopped' : 'Running';
  if (machine.runsAs?.[name]) {
    const [update] = inPlace(machine);
    machine.starts = [
      {
        at: draft.now,
        service: name,
        ...(failed && { failed }),
        ...(update && { with: update.id }),
      },
      ...(machine.starts ?? []),
    ];
  }
  if (name === 'RemoteAccess' && machine.vpnService) {
    machine.vpnService.using = machine.vpnService.chosen;
  }
  if (name === DATABASE && machine.database) {
    machine.database = {
      port: machine.database.port,
      using: machine.database.port,
      started: draft.now,
    };
  }
}
