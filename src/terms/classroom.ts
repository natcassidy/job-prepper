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
      'Which of its own sockets a projector or screen is showing. Several things can be plugged in, but it only looks at one.',
  },
  {
    name: 'Duplicate',
    words: ['Duplicate'],
    means:
      'Shows the same picture on both screens. Extend uses the second screen as extra space instead.',
  },
  {
    name: 'No signal',
    words: ['No signal'],
    means:
      'What many projectors and screens show when they’re on but no picture is arriving. The projector is working well enough to tell you.',
  },
];
