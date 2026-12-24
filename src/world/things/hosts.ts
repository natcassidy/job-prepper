import type { Thing } from '../thing';

/** A computer's own address list, edited by hand: thing 'caller hosts file', control a site's name. */
export const thing: Thing = {
  set: (world, { thing, control, to }) => {
    const [, on = ''] = /^(\S+) hosts file$/.exec(thing) ?? [];
    const machine = world.machines?.[on];
    if (!machine) return undefined;
    const file = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
    return {
      says: {
        where: `${machine.label}, ${file}`,
        does:
          to === 'removed' ? `delete the line for ${control}` : `add the line: ${to} ${control}`,
      },
      show: {
        as: 'document',
        title: `${machine.label}: ${file}`,
        rows: [[control, to === 'removed' ? 'Line removed' : `Now ${to}`]],
      },
      change: (draft) => {
        const hosts = { ...draft.machines?.[on]?.hosts };
        if (to === 'removed') delete hosts[control];
        else hosts[control] = to;
        Object.assign(draft.machines?.[on] ?? {}, { hosts });
      },
    };
  },
};
