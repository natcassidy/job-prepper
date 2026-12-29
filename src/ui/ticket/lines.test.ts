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

  it('wraps what ping and tracert say, with the address under its times', () => {
    const text = [
      'Tracing route to 10.20.4.32 over a maximum of 30 hops',
      '  1    <1 ms    <1 ms    <1 ms  10.20.12.1',
      '  2     *        *        *     Request timed out.',
      '    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),',
    ].join('\n');
    expect(lines(text).map(({ under }) => under)).toEqual([0, 7, 8, 4]);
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
