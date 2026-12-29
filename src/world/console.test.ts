import { describe, expect, it } from 'vitest';
import { ticket as database } from '../tickets/login-error';
import { tickets } from '../tickets/shared/all';
import { ticket } from '../tickets/site-wont-open';
import { type } from './console';
import { perform } from './perform';
import { parse } from './powershell/parse';

const world = ticket.healthy;
const say = (command: string, on = 'caller') => type(world, on, command);

describe('reading a line', () => {
  it('splits words, quotes, commas and pipes', () => {
    const { stages } = parse('dir "C:\\Program Files" | select Subject, NotAfter');
    expect(stages.map((stage) => [stage.name, ...stage.words.map((word) => word.list)])).toEqual([
      ['dir', ['C:\\Program Files']],
      ['select', ['Subject', 'NotAfter']],
    ]);
  });

  it('forgives what comes with pasted text', () => {
    expect(parse('  PS C:\\Users\\dana>  Get-Service\u00a0 –Name “W3SVC” ').line).toBe(
      'Get-Service -Name "W3SVC"',
    );
  });

  it('has nothing to do for an empty line', () => {
    expect(say('   ')).toEqual({ text: '', observed: [], known: true });
  });
});

describe('errors', () => {
  it('uses PowerShell’s words for a command that doesn’t exist, then one line of ours', () => {
    const { text, known, note } = say('Fix-Everything');
    expect(text).toContain(
      "The term 'Fix-Everything' is not recognized as the name of a cmdlet, function, script file, or operable program.",
    );
    expect(text).toContain('+ FullyQualifiedErrorId : CommandNotFoundException');
    expect(known).toBe(false);
    expect(note).toContain('Type help');
  });

  it('says when another machine has the command', () => {
    expect(say('Get-DnsServerResourceRecord centre.test').note).toContain('Another machine');
    expect(say('Get-DnsServerResourceRecord centre.test', 'dns01').known).toBe(true);
  });

  it('names a parameter that doesn’t exist, or could be two', () => {
    expect(say('Resolve-DnsName lms -Colour blue').text).toContain("parameter name 'Colour'");
    expect(say('Resolve-DnsName lms -N x').text).toContain('-Name -NoHostsFile');
    const remove = 'Remove-DnsServerResourceRecord centre.test lms A 10.20.4.15';
    expect(say(remove, 'dns01').text).toContain('positional parameter');
  });
});

describe('asking for a name', () => {
  it('times out where no DNS server lives, instead of saying there’s no such name', () => {
    expect(say('nslookup lms.centre.test 10.20.4.32').text).toContain('timed-out');
    expect(say('Resolve-DnsName lms.centre.test -Server 10.20.4.32').text).toContain('timeout');
    expect(say('nslookup lms.centre.test 8.8.8.8').text).toContain('Non-existent domain');
  });

  it('finds internet names from any server, and says the answer was passed on', () => {
    expect(say('nslookup www.example.com').text).toContain('Non-authoritative answer:');
    expect(say('nslookup lms.centre.test').text).not.toContain('Non-authoritative');
    expect(say('Resolve-DnsName www.example.com').text).toContain('203.0.113.80');
  });
});

it('looks a name up the ordinary way with -DnsOnly, which doesn’t skip the hosts file', () => {
  const left = structuredClone(world);
  const caller = left.machines?.caller;
  if (caller) caller.hosts = { 'lms.centre.test': '10.20.4.99' };
  const found = (more: string) => type(left, 'caller', `Resolve-DnsName lms.centre.test ${more}`);
  expect(found('-DnsOnly').text).toContain('10.20.4.99');
  expect(found('-DnsOnly').observed).toEqual(found('').observed);
  expect(found('-NoHostsFile').text).not.toContain('10.20.4.99');
});

describe('pipes', () => {
  it('teach only what’s left on the screen', () => {
    const store = 'Get-ChildItem Cert:\\LocalMachine\\My';
    expect(say(store, 'lms01').observed).toEqual([]);
    expect(say(`${store} | select Subject`, 'lms01').observed).toEqual([]);
    expect(say(`${store} | select dnsnamelist, notafter`, 'lms01').observed).toHaveLength(1);
    expect(say(`${store} | fl`, 'lms01').observed).toHaveLength(1);
  });
});

it('lists its commands with help, and never the ones a machine doesn’t have', () => {
  expect(say('help').text).toContain('Resolve-DnsName');
  expect(say('help').text).not.toContain('DnsServerResourceRecord');
  expect(say('help nslookup').text).toContain('nslookup lms.centre.test 10.20.0.10');
});

describe('times and dates', () => {
  it('average nothing when every reply took less than a millisecond', () => {
    const { text } = type(database.healthy, 'lms01', 'ping 10.20.4.40');
    expect(text).toContain('time<1ms');
    expect(text).toContain('Average = 0ms');
  });

  it('head a change list with today’s, so its rows can be placed', () => {
    const lists = tickets.filter(
      ({ healthy }) => healthy.now && healthy.documents?.['change list'],
    );
    expect(lists.length).toBeGreaterThan(0);
    for (const { healthy } of lists) {
      const { show } = perform(healthy, { do: 'look', at: 'change list' });
      expect(show).toMatchObject({ rows: expect.arrayContaining([['Today', expect.anything()]]) });
    }
  });
});
