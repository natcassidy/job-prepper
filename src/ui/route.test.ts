import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('parseRoute', () => {
  it.each(['', '#', '#today', '#today/'])('opens Today for "%s"', (hash) => {
    expect(parseRoute(hash)).toEqual({ page: 'today' });
  });

  it.each(['#notebook', '#notebook/'])('opens the Notebook for "%s"', (hash) => {
    expect(parseRoute(hash)).toEqual({ page: 'notebook' });
  });

  it.each(['#nope', '#ticket', '#ticket/nope', '#today/extra', '#%E0%A4%A', '#constructor'])(
    'says "%s" is unknown',
    (hash) => {
      expect(parseRoute(hash)).toEqual({ page: 'unknown' });
    },
  );
});
