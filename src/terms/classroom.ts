import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'HDMI',
    words: ['HDMI'],
    means:
      'One cable for picture and sound. The two ends also talk to each other, so a laptop knows when a screen is attached and what it can show.',
  },
  {
    name: 'Source',
    words: ['source', 'the right source'],
    means:
      'Which of its own sockets a projector or screen is showing, also called its input. Several things can be plugged in, but it only looks at one.',
  },
  {
    name: 'Duplicate',
    words: ['Duplicate'],
    means:
      'Shows the same picture on both screens. Extend uses the second screen as extra space instead.',
  },
  {
    name: 'PC screen only',
    words: ['PC screen only'],
    means:
      'A Windows setting that leaves the second screen blank and uses only the computer’s own. Windows key + P changes it.',
  },
  {
    name: 'VGA',
    words: ['VGA'],
    means:
      'An older kind of video plug that many projectors still have. It carries a picture but no sound.',
  },
  {
    name: 'No signal',
    words: ['No signal'],
    means:
      'What many projectors and screens show when they’re on but no picture is arriving. The projector is working well enough to tell you.',
  },
];
