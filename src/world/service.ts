import type { Machine, World } from '../engine/contract';
import { DATABASE } from './names';

/** How a service starts when the computer does. */
export function startType(machine: Machine, name: string) {
  return machine.startup?.[name] ?? 'Automatic';
}

/** Starts a service, or starts it again. Each one reads its settings as it starts. */
export function startService(draft: World, on: string, name: string) {
  const machine = draft.machines?.[on];
  if (!machine?.services || startType(machine, name) === 'Disabled') return;
  machine.services[name] = 'Running';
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
