import { describe, expect, it } from 'vitest';
import type { SoundRoom, World } from '../engine/contract';
import { ticket } from '../tickets/echo';
import { ticket as mic } from '../tickets/silent-mic';
import { inWords, perform } from './perform';
import { controls, controlsNow, echo, studentsInRoom, voice, voiceAt } from './sound';

// SPOILERS: this uses the faults of the two tickets about sound.

type Change = (room: SoundRoom) => void;
const world = (change: Change = () => {}, from = ticket): World => {
  const world = structuredClone(from.healthy);
  if (world.sound) change(world.sound);
  return world;
};
const room = (change?: Change): SoundRoom => world(change).sound as SoundRoom;
const look = (world: World, at: string) => perform(world, { do: 'look', at: `sound/${at}` });
const seen = (world: World, at: string) => look(world, at).observed[0];

describe('the voice from the front of the room', () => {
  it.each<[string, Change, string]>([
    ['is clear when everything is as it should be', () => {}, 'clear'],
    ['stops at a flat battery', (r) => (r.mic.battery = 'flat'), 'nothing'],
    ['stops at mute', (r) => (r.mic.muted = true), 'nothing'],
    ['stops at a send that’s down', (r) => (r.mixer.laptop.mic = 0), 'nothing'],
    ['goes past a call that listens to a headset', (r) => (r.call.mic = 'Headset'), 'nothing'],
    ['is far away on the laptop’s own mic', (r) => (r.call.mic = 'Laptop'), 'far away'],
    [
      'is there on the laptop’s own mic, whatever the clip-on does',
      (r) => {
        r.call.mic = 'Laptop';
        r.mic.battery = 'flat';
      },
      'far away',
    ],
  ])('%s', (_, change, is) => {
    expect(voice(room(change))).toBe(is);
  });

  it('comes twice when another laptop in the room plays the call as well', () => {
    expect(voice(room((r) => (r.guest = { whose: 'Marcus', sound: true })))).toBe('twice');
    expect(voice(room((r) => (r.guest = { whose: 'Marcus', sound: false })))).toBe('clear');
  });

  it('is all that the room hears while the students are muted', () => {
    const muted = world((r) => (r.studentsMuted = true));
    expect(seen(muted, 'speakers')).toMatchObject({ voice: true, students: false });
  });

  it('comes out of the speakers without the laptop having it', () => {
    const at = voiceAt(room((r) => (r.mixer.laptop.mic = 0)));
    expect([at.speakers, at.laptopGets]).toEqual([true, false]);
  });

  it('tells mute from a flat battery on the receiver, by the signal', () => {
    expect(
      seen(
        world((r) => (r.mic.muted = true)),
        'receiver',
      ),
    ).toMatchObject({
      radio: true,
      sound: false,
    });
    expect(
      seen(
        world((r) => (r.mic.battery = 'flat')),
        'receiver',
      ),
    ).toMatchObject({
      radio: false,
      sound: false,
    });
  });
});

describe('the echo', () => {
  const guest: Change = (r) => (r.guest = { whose: 'Marcus', sound: true });
  const laptop: Change = (r) => (r.call.mic = 'Laptop');
  const sent: Change = (r) => (r.mixer.laptop.call = 7);
  const quiet: Change = (r) => (r.mixer.speakers.call = 2);
  const both =
    (...all: Change[]): Change =>
    (r) => {
      for (const each of all) each(r);
    };

  it.each<[string, Change, string]>([
    ['isn’t there when the mixer takes it out', () => {}, 'none'],
    ['is there without echo cancelling', (r) => (r.mixer.cancels = false), 'clear'],
    ['comes from another laptop that plays the call', guest, 'clear'],
    [
      'doesn’t come from one with its sound off',
      (r) => (r.guest = { whose: 'Marcus', sound: false }),
      'none',
    ],
    ['comes from a mic that the mixer doesn’t handle', laptop, 'clear'],
    ['comes from a send', sent, 'clear'],
    ['gets quieter with the speakers, if it’s in the air', both(laptop, quiet), 'quieter'],
    ['stays as it is if another laptop plays it', both(guest, quiet), 'clear'],
    ['stays as it is if it’s never in the air', both(sent, quiet), 'clear'],
    [
      'can’t be heard by people who can’t talk',
      both(sent, (r) => (r.studentsMuted = true)),
      'none',
    ],
  ])('%s', (_, change, is) => {
    expect(echo(room(change))).toBe(is);
  });

  it('is told apart by one test: the mics muted, and a student talking', () => {
    const muted = (change: Change) => seen(world(change), 'mixer/muted');
    expect(muted(guest)).toMatchObject({ echo: false, voice: false, meter: false });
    expect(muted(laptop)).toMatchObject({ echo: true, voice: true, meter: false });
    expect(muted(sent)).toMatchObject({ echo: true, voice: false, meter: true });
  });

  it('costs the back row the students, when it’s cured by turning them down', () => {
    expect(studentsInRoom(room(quiet))).toBeLessThan(5);
    expect(seen(world(both(laptop, quiet)), 'speakers')).toMatchObject({ students: false });
  });
});

describe('the controls', () => {
  it('all do something, and all say what', () => {
    const start = world(undefined, mic);
    for (const { action } of controls) {
      const result = perform(start, action);
      expect(result.minutes, inWords(start, action).does).toBeGreaterThan(0);
      expect(result.show, inWords(start, action).does).toBeDefined();
    }
  });

  it('offer a headset only to someone who has one', () => {
    const named = (r: SoundRoom) => controlsNow(r).map(({ label }) => label);
    const label = 'Set the call’s microphone to Headset (Bluetooth)';
    expect(named(room())).not.toContain(label);
    expect(named(room((r) => (r.headset = true)))).toContain(label);
  });

  it('say so when nothing changes', () => {
    const { show } = perform(world(), {
      do: 'set',
      thing: 'sound/laptop',
      control: 'microphone',
      to: 'Room 12',
    });
    expect(JSON.stringify(show)).toContain('Nothing changes');
  });
});
