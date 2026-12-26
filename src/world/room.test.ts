import { describe, expect, it } from 'vitest';
import type { VideoRoom, World } from '../engine/contract';
import { broken } from '../engine/run';
import { ticket } from '../tickets/blank-projector';
import { inWords, perform } from './perform';
import { controls, onScreen, picture } from './room';

// SPOILERS: this uses the faults of the classroom ticket.

const room = (change: (room: VideoRoom) => void = () => {}): World => {
  const world = structuredClone(ticket.healthy);
  if (world.room) change(world.room);
  return world;
};
const wall = (world: World) => world.room && onScreen(world.room, world.room.owner);
const set = (world: World, thing: string, control: string, to: string) =>
  perform(world, { do: 'set', thing: `room/${thing}`, control, to });

describe('the picture on the wall', () => {
  it.each<[string, (room: VideoRoom) => void]>([
    ['Priya’s slides', () => {}],
    ['“No signal”', (r) => (r.panel.input = '2')],
    ['“No signal”', (r) => (r.laptop.mode = 'PC screen only')],
    ['“No signal”', (r) => (r.cable.good = false)],
    ['“No signal”', (r) => (r.projector.source = 'VGA')],
    [
      'The room PC’s desktop',
      (r) => Object.assign(r, { panel: { input: '2' }, pc: { awake: true } }),
    ],
    ['Nothing. It’s off', (r) => (r.projector.power = 'off')],
    ['Nothing. It’s black', (r) => (r.projector.muted = true)],
    [
      'An empty desktop. The slides are still in a window on Priya’s laptop',
      (r) => (r.laptop.mode = 'Extend'),
    ],
  ])('%s', (says, change) => {
    expect(wall(room(change))).toBe(says);
  });

  it('doesn’t show the room PC once the laptop has taken its socket', () => {
    const { world } = set(
      room((r) => (r.pc.awake = true)),
      'cable',
      'socket',
      '2',
    );
    expect(world.room && picture(world.room).screen).toBe('no signal');
  });
});

describe('working the room', () => {
  const faults = ticket.causes.map((cause) => [cause.round, broken(ticket, cause)] as const);

  it.each(faults)('every control does something sensible: %s', (_, world) => {
    for (const { action, label } of controls) {
      const before = structuredClone(world);
      const done = perform(world, action);
      expect(world).toEqual(before);
      expect(done.show).toMatchObject({ as: 'document' });
      expect(inWords(world, action).does).toBe(label);
      if (action.do === 'look') expect(done.changed, label).toBe(false);
    }
  });

  it('only shows a picture for a moment when the rest of the way is clear', () => {
    const flashes = (change: (room: VideoRoom) => void) => {
      const { observed } = perform(room(change), { do: 'look', at: 'room/cable/reseat' });
      return observed[0]?.flash;
    };
    expect(flashes((r) => (r.cable.good = false))).toBe(true);
    expect(flashes(() => {})).toBe(false);
    expect(
      flashes((r) => {
        r.cable.good = false;
        r.panel.input = '2';
      }),
    ).toBe(false);
  });

  it('puts everything back after trying something', () => {
    const world = room((r) => (r.panel.input = '2'));
    for (const at of ['room/cable/spare', 'room/pc', 'room/projector/restart']) {
      expect(perform(world, { do: 'look', at }).world).toBe(world);
    }
  });

  it('says what was already set, and changes nothing', () => {
    const { changed, observed, show } = set(room(), 'panel', 'input', '1');
    expect(changed).toBe(false);
    expect(observed).toEqual([{ topic: 'room.panel', input: '1', from: 'laptop' }]);
    expect(JSON.stringify(show)).toContain('1 was already lit');
  });

  it('can’t change a display mode while there’s no second screen', () => {
    const world = room((r) => (r.cable.good = false));
    expect(set(world, 'laptop', 'display mode', 'PC screen only').changed).toBe(false);
  });

  it('goes back to the first cable', () => {
    const swapped = set(
      room((r) => (r.cable.good = false)),
      'cable',
      'in use',
      'spare',
    ).world;
    expect(wall(swapped)).toBe('Priya’s slides');
    expect(wall(set(swapped, 'cable', 'in use', 'first').world)).toBe('“No signal”');
  });

  it('makes looking cheap and restarting dear', () => {
    const cost = (at: string) => perform(room(), { do: 'look', at }).minutes;
    expect(cost('room/screen')).toBe(0);
    expect(cost('room/panel')).toBeLessThan(cost('room/cable/spare'));
    expect(cost('room/cable/spare')).toBeLessThan(cost('room/pc'));
    expect(cost('room/pc')).toBeLessThan(cost('room/projector/restart'));
  });
});
