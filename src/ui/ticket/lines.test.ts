import { describe, expect, it } from 'vitest';
import { lines } from './lines';

describe('console output', () => {
  it('joins a value that was broken to fit, and says where it starts', () => {
    const text =
      'TimeCreated : 2026-04-14\nMessage     : A long message\n              that goes on';
    expect(lines(text)).toEqual([
      { text: 'TimeCreated : 2026-04-14', under: 14 },
      { text: 'Message     : A long message that goes on', under: 14 },
    ]);
  });

  it('keeps the lines of a longer message apart, after its first paragraph', () => {
    const text =
      'Message : It was locked.\n\n          Subject:\n          \tName:\tpriya\nId      : 4';
    expect(lines(text)).toEqual([
      { text: 'Message : It was locked.', under: 10 },
      { text: '' },
      { text: 'Subject:', within: 10 },
      { text: '\tName:\tpriya', within: 10 },
      { text: 'Id      : 4', under: 10 },
    ]);
  });

  it('knows a list that starts further in', () => {
    const [first] = lines('    IP:port                      : 0.0.0.0:443');
    expect(first?.under).toBe(35);
  });

  it('leaves tables, warnings and ipconfig as they are', () => {
    const text = [
      'WARNING: Ping to 10.20.4.40 failed with status: TimedOut',
      'Status   Name',
      '-----    ----',
      '   IPv4 Address. . . . . . . . . . . : 10.20.8.51',
    ].join('\n');
    expect(lines(text)).toEqual(text.split('\n').map((line) => ({ text: line })));
  });
});
