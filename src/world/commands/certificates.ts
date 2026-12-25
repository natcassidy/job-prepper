import type { Command } from '../command';
import { when } from '../powershell/format';

/** Certificate stores, which PowerShell shows as folders. */
export const commands: Command[] = [
  {
    name: 'Get-ChildItem',
    aliases: ['dir', 'ls', 'gci'],
    summary: 'List the certificates in a store',
    example: 'Get-ChildItem Cert:\\LocalMachine\\My | Format-List DnsNameList, Issuer, NotAfter',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.security/about/about_certificate_provider',
    params: [
      { name: 'Path', position: 0 },
      { name: 'Recurse', isSwitch: true },
    ],
    paths: ['Cert:\\LocalMachine\\My'],
    errorId: 'Microsoft.PowerShell.Commands.GetChildItemCommand',
    run: ({ world, on, machine, get }) => {
      const path = (get('Path') ?? '').replace(/\//g, '\\').replace(/\\$/, '');
      const [, store] = /^cert:\\localmachine\\(\w+)$/i.exec(path) ?? [];
      if (!store) {
        return {
          text: '',
          note: 'This console only lists the computer’s certificates: Cert:\\LocalMachine\\My.',
        };
      }
      if (store.toLowerCase() !== 'my') {
        return {
          text: '',
          note: 'This console only has the My store, where a computer keeps its own.',
        };
      }
      const found = machine.certificates ?? [];
      return {
        objects: {
          before:
            '\n\n   PSParentPath: Microsoft.PowerShell.Security\\Certificate::LocalMachine\\My\n',
          items: found.map(({ subject, names, issuer, notAfter, thumbprint }) => ({
            Subject: subject,
            DnsNameList: `{${names.join(', ')}}`,
            Issuer: issuer,
            Thumbprint: thumbprint,
            NotAfter: when(notAfter),
          })),
          layout: ['Thumbprint', 'Subject'],
        },
        // Browsers go by the list of names and ignore the subject.
        observed: found.flatMap(({ names, notAfter }) =>
          names.map((name) => ({
            saw: { topic: 'cert.read', on, name, inDate: notAfter > world.now },
            in: ['DnsNameList', 'NotAfter'],
          })),
        ),
      };
    },
  },
];
