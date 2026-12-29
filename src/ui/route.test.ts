import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('parseRoute', () => {
  it.each(['', '#', '#today', '#today/'])('opens Today for "%s"', (hash) => {
    expect(parseRoute(hash)).toEqual({ page: 'today' });
  });

  it.each(['#notebook', '#notebook/'])('opens the Notebook for "%s"', (hash) => {
    expect(parseRoute(hash)).toEqual({ page: 'notebook' });
  });

  it('opens a ticket that exists', () => {
    expect(parseRoute('#ticket/site-wont-open')).toEqual({
      page: 'ticket',
      id: 'site-wont-open',
    });
  });

  it('opens a shift, and each of its calls', () => {
    expect(parseRoute('#shift')).toEqual({ page: 'shift' });
    expect(parseRoute('#shift/blank-projector')).toEqual({ page: 'shift', id: 'blank-projector' });
  });

  it('opens the network, and each of its calls', () => {
    expect(parseRoute('#network')).toEqual({ page: 'network' });
    expect(parseRoute('#network/look-around')).toEqual({ page: 'network', id: 'look-around' });
    expect(parseRoute('#network/call-1')).toEqual({ page: 'network', id: 'call-1' });
  });

  it('opens a lab only where a ticket has one', () => {
    expect(parseRoute('#lab/site-wont-open')).toEqual({
      page: 'lab',
      id: 'site-wont-open',
    });
    expect(parseRoute('#lab/blank-projector')).toEqual({ page: 'unknown' });
  });

  it.each([
    '#nope',
    '#ticket',
    '#ticket/nope',
    '#lab/nope',
    '#shift/nope',
    '#network/nope',
    '#today/extra',
    '#%E0%A4%A',
    '#constructor',
  ])('says "%s" is unknown', (hash) => {
    expect(parseRoute(hash)).toEqual({ page: 'unknown' });
  });
});
