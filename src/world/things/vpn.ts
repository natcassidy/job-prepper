import type { Row, World } from '../../engine/contract';
import type { Thing } from '../thing';
import { whyNot } from '../vpn';

/**
 * The VPN away from the console.
 *
 * Look: 'caller/vpn' tries to connect. Changes: which certificate the server's VPN service uses, and
 * a laptop's clock.
 */
export const thing: Thing = {
  look: (world, at) => {
    const [, on = ''] = /^([^/]+)\/vpn$/.exec(at) ?? [];
    const machine = world.machines?.[on];

    if (machine?.vpn) {
      const failure = whyNot(world, machine);
      const { name: called } = machine.vpn;
      return {
        show: {
          as: 'document',
          title: `${machine.label}, Settings > Network & internet > VPN`,
          rows: failure
            ? [
                [called, `Can’t connect to ${called}`],
                ['It says', failure.says],
              ]
            : [[called, 'Connected']],
        },
        observed: [{ topic: 'vpn.tried', on, ok: !failure, ...(failure && { why: failure.why }) }],
      };
    }
    return undefined;
  },

  set: (world, { thing, control, to }) => {
    const [on = '', part] = thing.split('/');
    const machine = world.machines?.[on];
    const change = changes[`${part} ${control}`];
    if (!machine || !change) return undefined;
    const { where, does, result } = change;
    return {
      says: { where: `${machine.label}, ${where}`, does: does(to) },
      show: { as: 'document', title: machine.label, rows: [result(to)] },
      change: (draft) => change.make(draft, on, to),
    };
  },
};

interface Change {
  where: string; // the window it's done in
  does: (to: string) => string;
  result: (to: string) => Row; // true from now on, whatever is changed next
  make: (draft: World, on: string, to: string) => void;
}

const changes: Record<string, Change> = {
  'rras certificate': {
    where: 'Routing and Remote Access > the server’s Properties > Security',
    does: (to) => `Under SSL Certificate Binding, choose the new certificate for ${to}`,
    result: (to) => [
      'Chosen certificate',
      `The new one, for ${to}. The service picks it up when it restarts`,
    ],
    make: (draft, on, to) => {
      const server = draft.machines?.[on];
      const newest = server?.certificates?.findLast(({ names }) => names.includes(to));
      if (server?.vpnService && newest) server.vpnService.chosen = newest.thumbprint;
    },
  },
  'clock days back': {
    where: 'Settings > Time & language > Date & time',
    does: (to) => `Turn off “Set time automatically”, then set the date back ${to} days`,
    result: (to) => ['Date', `${to} days ago`],
    make: (draft, on, to) => {
      const machine = draft.machines?.[on];
      const date = new Date(`${draft.now.slice(0, 10)}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() - Number(to));
      if (machine) machine.clock = `${date.toISOString().slice(0, 10)}${draft.now.slice(10)}`;
    },
  },
};
