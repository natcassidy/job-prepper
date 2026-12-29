import type { Run } from '../../engine/run';

/** Windows that only one computer has, by the last part of where they are. */
export const windows: Record<string, string> = {
  firewall: 'Windows Defender Firewall',
  'site log': 'The site’s own log',
  'security log': 'Event Viewer, the Security log',
  'system log': 'Event Viewer, the System log',
  'saved passwords': 'Credential Manager',
  'mail log': 'The mail server’s own log',
  'sign-in rules': 'Local Security Policy',
  'network socket': 'Its network cable',
  service: 'Services: the app’s own service',
  'folder sizes': 'File Explorer: what’s using the space',
  'folder limits': 'File Server Resource Manager',
  'upload settings': 'IIS Manager: the site’s upload limit',
  'folder permissions': 'Folder properties, Security',
  'backup log': 'The backup job’s own log',
  'shared drive': 'File Explorer: the shared drive',
  'open folder': 'The folder, by its address',
  'recycle bin': 'Recycle Bin',
  'previous versions': 'Folder properties, Previous Versions',
  'backup history': 'The backups that are kept',
};

/** What a place is called on its button. Nothing, when this computer doesn't have it. */
export function nameOf({ world }: Pick<Run, 'world'>, at: string): string | undefined {
  const document = world.documents?.[at];
  if (document) return document.title;
  const [on = '', kind = '', what = ''] = at.split('/');
  const machine = world.machines?.[on];
  switch (kind) {
    case 'browser':
      return what === 'any-other-site' ? 'A different site' : `https://${what}`;
    case 'link':
      return `${world.links?.[what]?.label}’s link`;
    case 'sign-in':
      return `Sign in to https://${what}`;
    case 'hand in':
      return machine?.user && `Hand in a file for ${what}`;
    case 'sign in as':
      // Only on a computer that people sit down at, in a ticket about signing in to one.
      return machine?.remembers && `See ${called(what)} try to sign in`;
    case 'certificate':
      if (world.links?.[what]) return 'The certificate the site shows';
      return machine?.vpn && `The certificate that ${what} shows`;
    case 'vpn':
      return 'VPN settings, and try to connect';
    default:
      return windows[kind];
  }
}

/** The same with the computer it's on, for the middle of a sentence. */
export function placeName(run: Run, at: string): string {
  const machine = run.world.machines?.[at.split('/')[0] ?? ''];
  const label = nameOf(run, at) ?? at;
  return machine ? `“${label}” on ${machine.label}` : `“${label}”`;
}

/** People sign in with their first name: 'dana' is Dana. */
const called = (who: string) => who.charAt(0).toUpperCase() + who.slice(1);
