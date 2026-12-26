import type { SoundRoom } from '../../engine/contract';

/** Room 12 with its sound set up as it should be. Tickets 11 and 12 start from this. */
export const classroom: Omit<SoundRoom, 'owner' | 'back'> = {
  mic: { battery: 'good', muted: false },
  mixer: {
    speakers: { mic: 6, call: 7 },
    laptop: { mic: 7, call: 0 },
    cancels: true,
  },
  call: { mic: 'Room 12', speakers: 'Room 12' },
};
