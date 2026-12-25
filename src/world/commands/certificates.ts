import type { Certificate, Machine, World } from '../../engine/contract';
import type { Command, Seen } from '../command';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';

/** The file with the centre's own root certificate in it, wherever someone has saved a copy. */
const rootFile = /(^|\\)CentreCA\.cer$/i;

/** Two that every Windows computer has. The real list is much longer. */
const windowsRoots: Certificate[] = [
  {
    subject:
      'CN=Microsoft Root Certificate Authority 2011, O=Microsoft Corporation, L=Redmond, S=Washington, C=US',
    names: [],
    issuer:
      'CN=Microsoft Root Certificate Authority 2011, O=Microsoft Corporation, L=Redmond, S=Washington, C=US',
    notAfter: '2036-03-22T18:13:04',
    thumbprint: '8F43288AD272F3103B6FB1428485EA3014C0BCFE',
  },
  {
    subject:
      'CN=Microsoft Root Certificate Authority 2010, O=Microsoft Corporation, L=Redmond, S=Washington, C=US',
    names: [],
    issuer:
      'CN=Microsoft Root Certificate Authority 2010, O=Microsoft Corporation, L=Redmond, S=Washington, C=US',
    notAfter: '2035-06-23T18:04:01',
    thumbprint: '3B1EFD3A66EA28B16697394703A72CA340A05BD5',
  },
];

interface Store {
  path: string;
  about: string;
  holds: (machine: Machine) => Certificate[];
}

const stores: Record<string, Store> = {
  'localmachine\\my': {
    path: 'LocalMachine\\My',
    about: 'the computer’s own certificates',
    holds: ({ certificates = [] }) => certificates,
  },
  'localmachine\\root': {
    path: 'LocalMachine\\Root',
    about: 'the issuers the computer trusts',
    holds: ({ trustedRoots = [] }) => [...trustedRoots, ...windowsRoots],
  },
  'currentuser\\root': {
    path: 'CurrentUser\\Root',
    about: 'the issuers this person trusts',
    // One person's list includes everything the computer trusts.
    holds: ({ trustedRoots = [], userRoots = [] }) => [
      ...userRoots,
      ...trustedRoots,
      ...windowsRoots,
    ],
  },
};

const known = Object.values(stores)
  .map(({ path, about }) => `Cert:\\${path} (${about})`)
  .join(', ');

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
    paths: Object.values(stores).map(({ path }) => `Cert:\\${path}`),
    errorId: 'Microsoft.PowerShell.Commands.GetChildItemCommand',
    run: ({ world, on, machine, get }) => {
      const store = named(get('Path') ?? '');
      if (!store) return { text: '', note: `This console only lists certificates: ${known}.` };
      const found = store.holds(machine);
      const isRoot = store.path.endsWith('Root');
      return {
        objects: {
          before: heading(store),
          items: found.map((each) => ({
            Subject: each.subject,
            DnsNameList: `{${each.names.join(', ')}}`,
            Issuer: each.issuer,
            Thumbprint: each.thumbprint,
            ...(each.notBefore && { NotBefore: when(each.notBefore) }),
            NotAfter: when(each.notAfter),
          })),
          layout: ['Thumbprint', 'Subject'],
        },
        observed: isRoot ? trusts(world, on, store, found) : ownNames(world, on, found),
        ...(isRoot && { note: 'A real computer lists many more. This console leaves them out.' }),
      };
    },
  },
  {
    name: 'Import-Certificate',
    summary: 'Add a certificate from a file to a store',
    example:
      'Import-Certificate -FilePath C:\\Temp\\CentreCA.cer -CertStoreLocation Cert:\\LocalMachine\\Root',
    source: 'https://learn.microsoft.com/powershell/module/pki/import-certificate',
    params: [{ name: 'FilePath', position: 0 }, { name: 'CertStoreLocation' }],
    paths: Object.values(stores)
      .map(({ path }) => `Cert:\\${path}`)
      .filter((path) => path.endsWith('Root')),
    errorId: 'Microsoft.CertificateServices.Commands.ImportCertificateCommand',
    run: ({ world, on, line, get }) => {
      const store = named(get('CertStoreLocation') ?? '');
      if (!store?.path.endsWith('Root')) {
        return {
          text: '',
          note: 'Say which store, with -CertStoreLocation. This console can add to Cert:\\LocalMachine\\Root and Cert:\\CurrentUser\\Root.',
        };
      }
      const root = rootFile.test(get('FilePath') ?? '') && centreRoot(world);
      if (!root) {
        return {
          text: psError({
            from: 'Import-Certificate',
            message:
              'The system cannot find the file specified. 0x80070002 (WIN32: 2 ERROR_FILE_NOT_FOUND)',
            line,
            about: 'NotSpecified: (:) [Import-Certificate], FileNotFoundException',
            id: 'System.IO.FileNotFoundException,Microsoft.CertificateServices.Commands.ImportCertificateCommand',
          }),
          note: 'The centre’s own root certificate has been saved as C:\\Temp\\CentreCA.cer.',
        };
      }
      const key = store.path.startsWith('Local') ? 'trustedRoots' : 'userRoots';
      return {
        objects: {
          before: heading(store),
          items: [{ Thumbprint: root.thumbprint, Subject: root.subject }],
          layout: ['Thumbprint', 'Subject'],
        },
        change: (draft) => {
          const target = draft.machines?.[on];
          if (!target) return;
          const rest = (target[key] ?? []).filter((each) => each.thumbprint !== root.thumbprint);
          target[key] = [...rest, root];
        },
        ...(key === 'userRoots' && {
          note: 'Windows shows a warning here, and asks whether you’re sure.',
        }),
      };
    },
  },
];

function named(path: string): Store | undefined {
  const [, store = ''] = /^cert:\\(.+?)\\?$/i.exec(path.replace(/\//g, '\\')) ?? [];
  return stores[store.toLowerCase()];
}

function heading({ path }: Store): string {
  return `\n\n   PSParentPath: Microsoft.PowerShell.Security\\Certificate::${path}\n`;
}

/** The centre's root, from any computer that already trusts it. */
function centreRoot(world: World): Certificate | undefined {
  return Object.values(world.machines ?? {}).flatMap((each) => each.trustedRoots ?? [])[0];
}

/** Browsers go by the list of names and ignore the subject. */
function ownNames(world: World, on: string, found: Certificate[]): Seen[] {
  return found.flatMap(({ names, notAfter }) =>
    names.map((name) => ({
      saw: { topic: 'cert.read', on, name, inDate: notAfter > world.now },
      in: ['DnsNameList', 'NotAfter'],
    })),
  );
}

/** Whether each issuer the servers' certificates come from is on this list. */
function trusts(world: World, on: string, store: Store, found: Certificate[]): Seen[] {
  const issuers = new Set(
    Object.values(world.machines ?? {}).flatMap((each) =>
      (each.certificates ?? []).map(({ issuer }) => issuer),
    ),
  );
  return [...issuers].map((issuer) => {
    const trusted = found.some(({ subject }) => subject === issuer);
    return {
      saw: { topic: 'cert.root', on, store: store.path, issuer, trusted },
      in: ['Subject'],
      ...(trusted && { text: issuer }),
    };
  });
}
