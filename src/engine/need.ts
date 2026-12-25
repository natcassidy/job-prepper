/** For parts of the world a ticket knows are there. Says what's missing if they aren't. */
export function need<T>(part: T | undefined, what: string): T {
  if (part === undefined) throw new Error(`The world has no ${what}`);
  return part;
}
