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

  it('knows a list that starts further in', () => {
    const [first] = lines('    IP:port                      : 0.0.0.0:443');
    expect(first?.under).toBe(35);
  });

  it('wraps a sentence, and a line of ipconfig', () => {
    const error = `Resolve-DnsName : ${'words '.repeat(12)}`;
    expect(lines(error)).toEqual([{ text: error, under: 0 }]);
    const short = 'The operation completed successfully.';
    expect(lines(short)).toEqual([{ text: short, under: 0 }]);
    const [first] = lines('   IPv4 Address. . . . . . . . . . . : 10.20.8.51');
    expect(first?.under).toBe(39);
  });

  it('lines up what help says about each command', () => {
    const [first] = lines('Get-Date        See the date and time', true);
    expect(first?.under).toBe(16);
  });

  it('leaves tables and warnings as they are', () => {
    const text = [
      'WARNING: Ping to 10.20.4.40 failed with status: TimedOut',
      'Status   Name',
      '-----    ----',
      '='.repeat(75),
    ].join('\n');
    expect(lines(text)).toEqual(text.split('\n').map((line) => ({ text: line })));
  });
});
