import type { Thing } from '../thing';

/** A list of dates means little without today's. */
const dated = ['change list', 'patch list'];

const day = (now: string) =>
  new Date(`${now.slice(0, 10)}T00:00Z`)
    .toLocaleDateString('en-GB', {
      ...{ weekday: 'long', day: 'numeric', month: 'long' },
      timeZone: 'UTC',
    })
    .replace(',', '');

/** Lists and notes the team keeps, by name. */
export const thing: Thing = {
  look: (world, at) => {
    const document = world.documents?.[at];
    return (
      document && {
        show: {
          as: 'document',
          title: document.title,
          rows:
            world.now && dated.includes(at)
              ? [['Today', day(world.now)], ...document.rows]
              : document.rows,
        },
        observed: [
          { topic: 'document.read', id: at, ...(document.proves && { proves: document.proves }) },
        ],
      }
    );
  },
};
