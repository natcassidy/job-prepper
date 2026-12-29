import type { Action, Ticket } from '../../engine/contract';
import type { Run } from '../../engine/run';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import styles from './ticket.module.css';

/** Windows that only one computer has, by the last part of where they are. */
const windows: Record<string, string> = {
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

/**
 * What can be opened besides a console: a browser on the chosen computer, its own windows, and the
 * team's documents. It comes from every place the ticket ever looks, so it says nothing about which
 * one matters.
 */
export function Places() {
  const { ticket, run, send, on } = usePlaying();
  const { onAny, onOne, documents } = places(ticket);
  const machine = run.world.machines?.[on];
  const open = (at: string) => (
    <button
      key={at}
      type="button"
      className={parts.button}
      onClick={() => send({ do: 'act', action: { do: 'look', at }, typed: true }, 'output')}
    >
      {name(run, at) ?? at}
    </button>
  );

  return (
    <fieldset className={styles.group}>
      <legend>Or open something ({machine?.label})</legend>
      <div className={parts.row}>
        {onAny('browser').map((site) => open(`${on}/browser/${site}`))}
        {machine?.vpn && open(`${on}/vpn`)}
        {['link', 'certificate', 'sign-in', 'hand in', 'sign in as'].flatMap((kind) =>
          onAny(kind).flatMap((site) => {
            const at = `${on}/${kind}/${site}`;
            return name(run, at) ? [open(at)] : [];
          }),
        )}
        {onOne(on).map((window) => open(`${on}/${window}`))}
        {documents.map((id) => open(id))}
      </div>
    </fieldset>
  );
}

/** What a place is called on its button. Nothing, when this computer doesn't have it. */
function name({ world }: Run, at: string): string | undefined {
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
  const label = name(run, at) ?? at;
  return machine ? `“${label}” on ${machine.label}` : `“${label}”`;
}

/** People sign in with their first name: 'dana' is Dana. */
const called = (who: string) => who.charAt(0).toUpperCase() + who.slice(1);

function places(ticket: Ticket) {
  const looks = [...ticket.steps.flatMap((step) => step.checks), ...ticket.goal].flatMap(
    ({ action }: { action: Action }) => (action.do === 'look' ? [action.at] : []),
  );
  const parted = [...new Set(looks)].map((at) => at.split('/'));
  return {
    /** Sites, for something every computer can do with one. */
    onAny: (kind: string) => [
      ...new Set(parted.flatMap(([, what, site]) => (what === kind && site ? [site] : []))),
    ],
    onOne: (on: string) =>
      parted.flatMap(([where, what = '']) => (where === on && windows[what] ? [what] : [])),
    documents: Object.keys(ticket.healthy.documents ?? {}).filter((id) => looks.includes(id)),
  };
}
