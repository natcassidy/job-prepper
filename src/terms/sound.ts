import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Echo cancelling (AEC)',
    words: ['Echo cancelling', 'echo cancelling'],
    means:
      'Taking a call’s own sound out of what a mic hears, so people don’t get their voices back. It can only take out what it knows was played.',
  },
  {
    name: 'Mix-minus',
    words: ['Mix-minus', 'mix-minus'],
    means:
      'A mix of everything minus one thing. What goes back to a call should be everything in the room minus the call itself.',
  },
  {
    name: 'Mixer',
    words: ['mixer', 'Mixer'],
    means:
      'A box that takes in several sounds and sends a different blend to each place that needs one. This one has a blend for the speakers and another for the laptop.',
  },
  {
    name: 'Send',
    words: ['Send', 'a send'],
    means:
      'A second way out of a mixer, with levels of its own. Turning one down there changes nothing in the room’s speakers.',
  },
  {
    name: 'Mic receiver',
    words: ['receiver'],
    means:
      'The other half of a wireless mic. It shows how strong the radio signal is, and separately whether there’s any sound in it.',
  },
];
