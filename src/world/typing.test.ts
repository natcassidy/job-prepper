import { describe, expect, it } from 'vitest';
import { ticket } from '../tickets/site-wont-open';
import { complete } from './complete';
import { type } from './console';

const world = ticket.healthy;
const NAME = 'lms.centre.test';

/** Every way of typing one check has to print and prove what the button does. */
const same: Record<string, { on: string; button: string; typed: string[] }> = {
  'looking up a name': {
    on: 'caller',
    button: `Resolve-DnsName ${NAME}`,
    typed: [
      `resolve-dnsname ${NAME}`,
      `RESOLVE-DNSNAME LMS.CENTRE.TEST`,
      `  Resolve-DnsName    ${NAME}  `,
      `Resolve-DnsName -Name ${NAME}`,
      `Resolve-DnsName -na ${NAME}`,
      `Resolve-DnsName -Name:${NAME}`,
      `Resolve-DnsName ${NAME}.`,
      `Resolve-DnsName ${NAME} -Type A`,
      `Resolve-DnsName ${NAME} -t A`,
      `Resolve-DnsName -Type A -Name ${NAME}`,
      `Resolve-DnsName “${NAME}”`,
      `Resolve-DnsName –Name ‘${NAME}’`,
      `PS C:\\Users\\dana> Resolve-DnsName ${NAME}`,
      `[LT-DANA]: PS> Resolve-DnsName ${NAME}`,
    ],
  },
  'testing a port': {
    on: 'caller',
    button: 'Test-NetConnection 10.20.4.32 -Port 443',
    typed: [
      'tnc 10.20.4.32 -Port 443',
      'TNC 10.20.4.32 -p 443',
      'tnc -ComputerName 10.20.4.32 -Port 443',
      'Test-NetConnection -Port 443 -ComputerName "10.20.4.32"',
      'test-netconnection -cn 10.20.4.32 –Port 443',
    ],
  },
  'reading a service': {
    on: 'lms01',
    button: 'Get-Service W3SVC',
    typed: ['gsv w3svc', 'Get-Service -Name W3SVC', 'get-service -n ’w3svc’'],
  },
  'reading a file': {
    on: 'caller',
    button: 'Get-Content C:\\Windows\\System32\\drivers\\etc\\hosts -Tail 4',
    typed: [
      'cat C:\\Windows\\System32\\drivers\\etc\\hosts -Tail 4',
      'gc c:\\windows\\system32\\drivers\\etc\\hosts -tail 4',
      'type $env:windir\\System32\\drivers\\etc\\hosts -Last 4',
    ],
  },
  'reading certificates': {
    on: 'lms01',
    button: 'Get-ChildItem Cert:\\LocalMachine\\My | Select-Object DnsNameList, NotAfter',
    typed: [
      'dir cert:\\localmachine\\my|select DnsNameList, notafter',
      'gci Cert:\\LocalMachine\\My | select-object DnsNameList, NotAfter',
      'ls Cert:\\LocalMachine\\My | Select DnsNameList, NotAfter',
    ],
  },
  'reading network settings': {
    on: 'caller',
    button: 'ipconfig /all',
    typed: ['IPCONFIG /ALL', 'ipconfig.exe /all', 'ipconfig   -all'],
  },
};

describe.each(Object.entries(same))('%s', (_, { on, button, typed }) => {
  it.each(typed)('%s', (line) => {
    const wanted = type(world, on, button);
    expect(wanted.observed).not.toEqual([]);
    expect(type(world, on, line)).toMatchObject({ text: wanted.text, observed: wanted.observed });
  });
});

describe('Tab', () => {
  const tab = (line: string, on = 'caller') => complete(world, on, line);

  it('finishes commands, parameters and paths, and keeps the rest of the line', () => {
    expect(tab('resolve')).toEqual(['Resolve-DnsName']);
    expect(tab('Resolve-DnsName lms.centre.test -ty')).toEqual([
      'Resolve-DnsName lms.centre.test -Type',
    ]);
    expect(tab('help Get-NetIP')).toEqual(['help Get-NetIPConfiguration']);
    expect(tab('gc C:\\Win')).toEqual(['gc C:\\Windows\\']);
    expect(tab('gc C:\\Windows\\')).toEqual(['gc C:\\Windows\\System32\\']);
    expect(tab('gci Cert:\\LocalMachine\\My | sel', 'lms01')).toEqual([
      'gci Cert:\\LocalMachine\\My | Select-Object',
    ]);
  });

  it('offers only what the machine has, and nothing for an empty line', () => {
    expect(tab('Get-DnsServer')).toEqual([]);
    expect(tab('Get-DnsServer', 'dns01')).not.toEqual([]);
    expect(tab('')).toEqual([]);
  });

  it('never gives away a name, an address or a service', () => {
    for (const line of ['Resolve-DnsName ', 'Resolve-DnsName l', 'tnc 10', 'Get-Service W']) {
      expect(tab(line), line).toEqual([]);
    }
  });
});

it('says when PowerShell needs a space', () => {
  expect(type(world, 'caller', 'ipconfig/all').note).toContain('ipconfig /all');
});

it('calls a real command real when it isn’t one of ours', () => {
  const { text, note, known } = type(world, 'caller', 'gpupdate /force');
  expect({ text, known }).toEqual({ text: '', known: false });
  expect(note).toContain('gpupdate is a real command');
});
