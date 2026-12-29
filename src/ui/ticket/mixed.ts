/**
 * The same things in another order. Each `seed` has an order of its own, and it's always the same
 * one, so a list doesn't move while it's being read and a place in it gives nothing away.
 */
export function mixed<T extends { id: string }>(items: T[], seed: string): T[] {
  return items
    .map((item) => ({ item, at: scatter(`${seed} ${item.id}`) }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

/** A number that looks random and only depends on the text (FNV-1a, with its last steps mixed again). */
function scatter(text: string): number {
  let hash = 0x811c9dc5;
  for (const letter of text) hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39);
  return (hash ^ (hash >>> 15)) >>> 0;
}
