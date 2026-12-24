import type { Thing } from '../thing';

/** Lists and notes the team keeps, by name. */
export const thing: Thing = {
  look: (world, at) => {
    const document = world.documents?.[at];
    return (
      document && {
        show: { as: 'document', title: document.title, rows: document.rows },
        observed: [
          { topic: 'document.read', id: at, ...(document.proves && { proves: document.proves }) },
        ],
      }
    );
  },
};
