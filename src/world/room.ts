import type { Action, DisplayMode, VideoRoom } from '../engine/contract';

/**
 * How a picture gets from a computer to the wall. The things in the room read and change this, and
 * the drawing shows it.
 *
 * It assumes the wall panel keeps every input awake, chosen or not, so a laptop still finds a
 * second screen when the panel is on the other input. Some equipment does and some doesn't.
 */
export interface Picture {
  from: 'laptop' | 'room PC' | 'none';
  screen: 'a picture' | 'an empty desktop' | 'no signal' | 'blank' | 'dark';
}

export function picture(room: VideoRoom): Picture {
  const { projector, panel, pc } = room;
  if (projector.power === 'off') return { from: 'none', screen: 'dark' };
  if (projector.muted) return { from: 'none', screen: 'blank' };
  const nothing: Picture = { from: 'none', screen: 'no signal' };
  if (projector.source !== 'HDMI') return nothing;
  if (panel.input === room.laptop.pluggedInto) {
    if (room.laptop.mode === 'PC screen only' || !room.cable.good) return nothing;
    // Extend adds the wall as extra space, so the slides stay where they were.
    return {
      from: 'laptop',
      screen: room.laptop.mode === 'Extend' ? 'an empty desktop' : 'a picture',
    };
  }
  // The room's own PC has socket 2, unless the laptop has taken it.
  return pc.awake && panel.input === '2' ? { from: 'room PC', screen: 'a picture' } : nothing;
}

/** What someone at the back of the room would say is on the wall. */
export function onScreen(room: VideoRoom, owner: string): string {
  const { from, screen } = picture(room);
  switch (screen) {
    case 'a picture':
      return from === 'laptop' ? `${owner}’s slides` : 'The room PC’s desktop';
    case 'an empty desktop':
      return `An empty desktop. The slides are still in a window on ${owner}’s laptop`;
    case 'no signal':
      return '“No signal”';
    case 'blank':
      return 'Nothing. It’s black';
    case 'dark':
      return 'Nothing. It’s off';
  }
}

/** How many screens the laptop knows about. It finds the second through the cable. */
export function screensFound(room: VideoRoom): 1 | 2 {
  return room.cable.good ? 2 : 1;
}

/** The names in the menu that Windows key + P opens. */
export const modes: DisplayMode[] = ['PC screen only', 'Duplicate', 'Extend', 'Second screen only'];

export const parts = ['laptop', 'cable', 'panel', 'pc', 'projector', 'screen'] as const;
export type Part = (typeof parts)[number];

export const partNames: Record<Part, string> = {
  laptop: 'Laptop',
  cable: 'HDMI cable',
  panel: 'Wall panel',
  pc: 'Room PC',
  projector: 'Projector',
  screen: 'Big screen',
};

export interface Control {
  part: Part;
  label: string;
  action: Exclude<Action, { do: 'run' }>;
}

const look = (part: Part, label: string, at: string): Control => ({
  part,
  label,
  action: { do: 'look', at: `room/${at}` },
});
const set = (part: Part, label: string, control: string, to: string): Control => ({
  part,
  label,
  action: { do: 'set', thing: `room/${part}`, control, to },
});

/** Everything that can be looked at or worked in the room, whether or not it helps. */
export const controls: Control[] = [
  look('laptop', 'Look at its display settings', 'laptop/displays'),
  ...modes.map((mode) =>
    set('laptop', `Press Windows key + P and choose ${mode}`, 'display mode', mode),
  ),
  look('cable', 'Check both ends', 'cable/ends'),
  look('cable', 'Unplug it, wait five seconds and plug it back in', 'cable/reseat'),
  look('cable', 'Try the spare cable, then put this one back', 'cable/spare'),
  set('cable', 'Swap in the spare, and leave it in', 'in use', 'spare'),
  set('cable', 'Go back to the first cable', 'in use', 'first'),
  set('cable', 'Plug it into socket 1', 'socket', '1'),
  set('cable', 'Plug it into socket 2', 'socket', '2'),
  look('panel', 'Look at its buttons', 'panel'),
  set('panel', 'Press 1', 'input', '1'),
  set('panel', 'Press 2', 'input', '2'),
  look('pc', 'Show it on the big screen, then set things back', 'pc'),
  look('projector', 'Check its light and source', 'projector'),
  look('projector', 'Turn it off and on', 'projector/restart'),
  set('projector', 'Switch its source to HDMI', 'source', 'HDMI'),
  set('projector', 'Switch its source to VGA', 'source', 'VGA'),
  look('screen', 'Read what it says', 'screen'),
];

/**
 * The controls to offer now. A setting that's already there is still offered, because leaving it out
 * would say what it is. Which cable is in is no secret.
 */
export function controlsNow(room: VideoRoom): Control[] {
  return controls.filter(({ action }) => {
    if (action.do === 'look')
      return action.at !== 'room/cable/spare' || room.cable.name === 'first';
    return action.control !== 'in use' || action.to !== room.cable.name;
  });
}

/** Which part of the room an action is about, if it's about the room at all. */
export function partOf(action: Action): Part | undefined {
  const name = action.do === 'look' ? action.at : action.do === 'set' ? action.thing : '';
  const [, part] = /^room\/(\w+)/.exec(name) ?? [];
  return parts.find((each) => each === part);
}
