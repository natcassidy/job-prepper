import { describe, expect, it } from 'vitest';
import { play, start } from '../engine/run';
import { ticket } from '../tickets/site-wont-open';
import version1 from './samples/version-1.json?raw';
import { createStore, finish, keep, read } from './store';

function memory(start: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(start));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

const run = start(ticket, 'old-record', 'guided');

describe('saving', () => {
  it('gives an unfinished run back exactly as it was', () => {
    const storage = memory();
    const asked = play(ticket, run, { do: 'ask', question: 'who' });
    createStore(() => storage).update(keep(asked));
    expect(createStore(() => storage).get().saved.current[ticket.id]).toEqual(asked);
  });

  it('keeps a finished run as its result, without the log', () => {
    const store = createStore(() => memory());
    store.update(keep(run));
    const hinted = play(ticket, run, { do: 'hint' });
    store.update(finish(hinted, '2026-03-09T13:00:00.000Z'));
    const { current, runs, writeUps } = store.get().saved;
    expect(current).toEqual({});
    expect(runs).toEqual([
      {
        ticket: 'site-wont-open',
        cause: 'old-record',
        round: 'guided',
        at: '2026-03-09T13:00:00.000Z',
        helped: true,
        wrong: 0,
      },
    ]);
    expect(writeUps).toHaveLength(1);
  });

  it.each([['version 1', version1]])('still reads %s', (_, text) => {
    const saved = read(text);
    expect(saved.runs).toHaveLength(1);
    expect(saved.writeUps[0]?.what).toBe('The name still pointed at the old server.');
  });
});

describe('when saving goes wrong', () => {
  it.each(['{ broken', '[]', 'null', '{"version":99}', '{"version":1,"runs":4}'])(
    'keeps a copy of data it can’t read: %s',
    (text) => {
      const storage = memory({ 'job-prepper': text });
      const store = createStore(() => storage);
      expect(store.get().trouble).toBe('unreadable');
      store.update(keep(run));
      expect(store.unreadable()).toBe(text);
    },
  );

  it('works without storage, and says so', () => {
    const store = createStore(() => {
      throw new Error('blocked');
    });
    expect(store.get().trouble).toBe('not-saved');
    store.update(keep(run));
    expect(store.get().saved.current[ticket.id]).toEqual(run);
    expect(store.get().trouble).toBe('not-saved');
  });
});
