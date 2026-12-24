import type { Command } from '../command';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';

/** Certificate stores, which PowerShell shows as folders. */
export const commands: Command[] = [
  {
    name: 'Get-ChildItem',
    aliases: ['dir', 'ls', 'gci'],
    summary: 'List the certificates in a store',
    example: 'Get-ChildItem Cert:\\LocalMachine\\My | Select-Object Subject, NotAfter',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.security/about/about_certificate_provider',
    params: [
      { name: 'Path', position: 0 },
      { name: 'Recurse', isSwitch: true },
    ],
    paths: ['Cert:\\LocalMachine\\My'],
    errorId: 'Microsoft.PowerShell.Commands.GetChildItemCommand',
    run: ({ world, on, machine, line, get }) => {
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
          text: psError({
            from: 'Get-ChildItem',
            message: `Cannot find path '${path}' because it does not exist.`,
            line,
            about: `ObjectNotFound: (${path}:String) [Get-ChildItem], ItemNotFoundException`,
            id: 'PathNotFound,Microsoft.PowerShell.Commands.GetChildItemCommand',
          }),
        };
      }
      const found = machine.certificates ?? [];
      return {
        objects: {
          before:
            '\n\n   PSParentPath: Microsoft.PowerShell.Security\\Certificate::LocalMachine\\My\n',
          items: found.map(({ subject, issuer, notAfter, thumbprint }) => ({
            Subject: subject,
            Issuer: issuer,
            Thumbprint: thumbprint,
            NotAfter: when(notAfter),
          })),
          layout: ['Thumbprint', 'Subject'],
        },
        observed: found.map(({ subject, notAfter }) => ({
          saw: { topic: 'cert.read', on, subject, inDate: notAfter > world.now },
          in: ['Subject', 'NotAfter'],
        })),
      };
    },
  },
];
