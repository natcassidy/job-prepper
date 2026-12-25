import type { Machine } from '../../engine/contract';
import type { Command } from '../command';
import { psError } from '../powershell/errors';

const learn = 'https://learn.microsoft.com/powershell/module/netsecurity';
const has = (machine: Machine) => !!machine.firewall;

/** What PowerShell prints for one rule. It leaves out the port and the address. */
const printed = (name: string, id: string) => ({
  Name: id,
  DisplayName: name,
  Description: '',
  DisplayGroup: '',
  Group: '',
  Enabled: 'True',
  Profile: 'Any',
  Platform: '{}',
  Direction: 'Inbound',
  Action: 'Allow',
  EdgeTraversalPolicy: 'Block',
  LooseSourceMapping: 'False',
  LocalOnlyMapping: 'False',
  Owner: '',
  PrimaryStatus: 'OK',
  Status: 'The rule was parsed successfully from the store. (65536)',
  EnforcementStatus: 'NotApplicable',
  PolicyStoreSource: 'PersistentStore',
  PolicyStoreSourceType: 'Local',
});

/** Windows Firewall. */
export const commands: Command[] = [
  {
    name: 'Get-NetFirewallRule',
    summary: 'List firewall rules. It doesn’t show their ports, but the firewall’s own window does',
    example: 'Get-NetFirewallRule -Direction Inbound | Format-Table DisplayName, Enabled, Action',
    source: `${learn}/get-netfirewallrule`,
    on: has,
    params: [
      { name: 'DisplayName' },
      { name: 'Direction' },
      { name: 'Enabled' },
      { name: 'Action' },
    ],
    errorId: 'Get-NetFirewallRule',
    run: ({ machine, get, line }) => {
      const wanted = get('DisplayName');
      const pattern = new RegExp(
        `^${(wanted ?? '*').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`,
        'i',
      );
      const found = /^outbound$/i.test(get('Direction') ?? '')
        ? []
        : (machine.firewall?.lets ?? []).filter(({ name }) => pattern.test(name));
      if (wanted && found.length === 0 && !wanted.includes('*')) {
        return {
          text: psError({
            from: 'Get-NetFirewallRule',
            message: `No MSFT_NetFirewallRule objects found with property 'DisplayName' equal to '${wanted}'.  Verify the value of the property and retry.`,
            line,
            about: `ObjectNotFound: (${wanted}:String) [Get-NetFirewallRule], CimJobException`,
            id: 'CmdletizationQuery_NotFound_DisplayName,Get-NetFirewallRule',
          }),
        };
      }
      return {
        objects: { items: found.map(({ name }, i) => printed(name, id(name, i))) },
        note: 'This leaves out the port and the address of each rule. Open the firewall’s own window to see those. A real server has many more rules.',
      };
    },
  },
  {
    name: 'New-NetFirewallRule',
    summary: 'Add a firewall rule. -RemoteAddress limits who it lets in',
    example:
      'New-NetFirewallRule -DisplayName "Web" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow',
    source: `${learn}/new-netfirewallrule`,
    on: has,
    params: [
      { name: 'DisplayName' },
      { name: 'Direction' },
      { name: 'Protocol' },
      { name: 'LocalPort' },
      { name: 'RemoteAddress' },
      { name: 'Action' },
    ],
    errorId: 'New-NetFirewallRule',
    run: ({ on, get }) => {
      const name = get('DisplayName');
      const port = Number(get('LocalPort'));
      const from = get('RemoteAddress');
      if (!name) return { text: '', note: 'Give the rule a name, with -DisplayName.' };
      if (!port || !/^tcp$/i.test(get('Protocol') ?? '')) {
        return {
          text: '',
          note: 'Say what it lets in. This console knows one port at a time: -Protocol TCP -LocalPort 443.',
        };
      }
      if (/^(outbound|block)$/i.test(get('Direction') ?? get('Action') ?? '')) {
        return { text: '', note: 'This console only adds rules that let something in.' };
      }
      return {
        objects: { items: [printed(name, '{6B0D4E17-3A95-4C2F-8E51-D7F2A09C4B38}')] },
        change: (draft) => {
          draft.machines?.[on]?.firewall?.lets.push({ name, port, ...(from && { from }) });
        },
      };
    },
  },
  {
    name: 'Set-NetFirewallProfile',
    summary: 'Turn the whole firewall on or off',
    example: 'Set-NetFirewallProfile -All -Enabled True',
    source: `${learn}/set-netfirewallprofile`,
    on: has,
    params: [
      { name: 'Name', position: 0, aliases: ['Profile'] },
      { name: 'All', isSwitch: true },
      { name: 'Enabled' },
    ],
    errorId: 'Set-NetFirewallProfile',
    run: ({ on, get }) => {
      const to = get('Enabled')?.toLowerCase();
      if (to !== 'true' && to !== 'false') {
        return { text: '', note: 'This console changes only -Enabled, to True or False.' };
      }
      return {
        text: '',
        change: (draft) => {
          const firewall = draft.machines?.[on]?.firewall;
          if (firewall) firewall.on = to === 'true';
        },
      };
    },
  },
];

function id(name: string, i: number): string {
  return `{${`${i}${name}`
    .split('')
    .map((letter) => letter.charCodeAt(0).toString(16).toUpperCase())
    .join('')
    .padEnd(32, '7')
    .slice(0, 32)
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')}}`;
}
