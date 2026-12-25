import type { Certificate, Machine, World } from '../../engine/contract';
import type { Command, Seen } from '../command';
import { psError } from '../powershell/errors';
import { when } from '../powershell/format';

/** The files with the centre's own issuers in them, wherever someone has saved a copy. */
const files: { name: RegExp; holds: (machine: Machine) => Certificate[] | undefined }[] = [
  { name: /(^|\\)CentreCA\.cer$/i, holds: ({ trustedRoots }) => trustedRoots },
  { name: /(^|\\)CentreIssuingCA\.cer$/i, holds: ({ intermediates }) => intermediates },
];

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

/** Another that comes with Windows, for its own tests. */
const windowsBetween: Certificate = {
  subject: 'CN=Root Agency',
  names: [],
  issuer: 'CN=Root Agency',
  notAfter: '2039-12-31T18:59:59',
  thumbprint: 'FEE449EE0E3965A5246F000E87FDE2A065FD89D4',
};

interface Store {
  path: string;
  about: string;
  holds: (machine: Machine) => Certificate[];
  adds?: 'trustedRoots' | 'intermediates' | 'userRoots'; // where a certificate from a file goes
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
    adds: 'trustedRoots',
  },
  'localmachine\\ca': {
    path: 'LocalMachine\\CA',
    about: 'the issuers in between, which Windows calls intermediate',
    holds: ({ intermediates = [] }) => [...intermediates, windowsBetween],
    adds: 'intermediates',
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
    adds: 'userRoots',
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
        observed: store.adds ? issuers(world, on, store, found) : ownNames(world, on, found),
        ...(store.adds && {
          note: 'A real computer lists many more. This console leaves them out.',
        }),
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
    paths: Object.values(stores).flatMap(({ path, adds }) => (adds ? [`Cert:\\${path}`] : [])),
    errorId: 'Microsoft.CertificateServices.Commands.ImportCertificateCommand',
    run: ({ world, on, line, get }) => {
      const store = named(get('CertStoreLocation') ?? '');
      const key = store?.adds;
      if (!store || !key) {
        return {
          text: '',
          note: 'Say which store, with -CertStoreLocation. This console can add to Root and CA under Cert:\\LocalMachine, and to Cert:\\CurrentUser\\Root.',
        };
      }
      const file = files.find(({ name }) => name.test(get('FilePath') ?? ''));
      // Any computer that has it will do: the file is a copy.
      const issuer =
        file && Object.values(world.machines ?? {}).flatMap((each) => file.holds(each) ?? [])[0];
      if (!issuer) {
        return {
          text: psError({
            from: 'Import-Certificate',
            message:
              'The system cannot find the file specified. 0x80070002 (WIN32: 2 ERROR_FILE_NOT_FOUND)',
            line,
            about: 'NotSpecified: (:) [Import-Certificate], FileNotFoundException',
            id: 'System.IO.FileNotFoundException,Microsoft.CertificateServices.Commands.ImportCertificateCommand',
          }),
          note: 'The certificate that vouches for all the centre’s others has been saved as C:\\Temp\\CentreCA.cer.',
        };
      }
      return {
        objects: {
          before: heading(store),
          items: [{ Thumbprint: issuer.thumbprint, Subject: issuer.subject }],
          layout: ['Thumbprint', 'Subject'],
        },
        change: (draft) => {
          const target = draft.machines?.[on];
          if (!target) return;
          const rest = (target[key] ?? []).filter((each) => each.thumbprint !== issuer.thumbprint);
          target[key] = [...rest, issuer];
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

/** Browsers go by the list of names and ignore the subject. */
function ownNames(world: World, on: string, found: Certificate[]): Seen[] {
  return found.flatMap(({ names, notAfter }) =>
    names.map((name) => ({
      saw: { topic: 'cert.read', on, name, inDate: notAfter > world.now },
      in: ['DnsNameList', 'NotAfter'],
    })),
  );
}

/** Whether each issuer that the servers' certificates come from, or lead back to, is on this list. */
function issuers(world: World, on: string, store: Store, found: Certificate[]): Seen[] {
  const named = new Set(
    Object.values(world.machines ?? {}).flatMap(({ certificates = [], intermediates = [] }) =>
      [...certificates, ...intermediates].map(({ issuer }) => issuer),
    ),
  );
  return [...named].map((issuer) => {
    const there = found.some(({ subject }) => subject === issuer);
    return {
      saw: { topic: 'cert.listed', on, store: store.path, issuer, there },
      in: ['Subject'],
      ...(there && { text: issuer }),
    };
  });
}
