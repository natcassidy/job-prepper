import type { Action, Ticket } from '../../engine/contract';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import styles from './ticket.module.css';

/** Windows that only one computer has, by the last part of where they are. */
const windows: Record<string, string> = {
  firewall: 'Windows Defender Firewall',
  'site log': 'The site’s own log',
  files: 'The shared files',
  credentials: 'Credential Manager',
  'phone log': 'Its web log, phones only',
  cable: 'Where its network cable goes',
  restart: 'Turn it off at the wall and on again',
};

/**
 * What can be opened besides a console: a browser on the chosen computer, its own windows, and the
 * team's documents. It comes from every place the ticket ever looks, so it says nothing about which
 * one matters.
 */
export function Places() {
  const { ticket, run, send, on } = usePlaying();
  const { onAny, onOne, phone, documents } = places(ticket);
  const machine = run.world.machines?.[on];
  const open = (at: string, label: string) => (
    <button
      key={at}
      type="button"
      className={parts.button}
      onClick={() => send({ do: 'act', action: { do: 'look', at }, typed: true }, 'output')}
    >
      {label}
    </button>
  );
  const labels: Record<string, (site: string) => string | undefined> = {
    browser: (site) => (site === 'any-other-site' ? 'A different site' : `https://${site}`),
    link: (link) => `${run.world.links?.[link]?.label}’s link`,
    'sign-in': (site) => `Sign in to https://${site}`,
    certificate: (site) =>
      run.world.links?.[site]
        ? 'The certificate the site shows'
        : machine?.vpn && `The certificate that ${site} shows`,
    // Only support signs in on servers.
    windows: (who) =>
      machine?.services?.W32Time ? `Ask ${capital(who)} to sign in to Windows` : undefined,
  };

  return (
    <>
      <fieldset className={styles.group}>
        <legend>Or open something on {machine?.label}</legend>
        <div className={parts.row}>
          {onAny('browser').map((site) =>
            open(`${on}/browser/${site}`, labels.browser?.(site) ?? ''),
          )}
          {machine?.vpn && open(`${on}/vpn`, 'VPN settings, and try to connect')}
          {['windows', 'link', 'certificate', 'sign-in'].flatMap((kind) =>
            onAny(kind).flatMap((site) => {
              const label = labels[kind]?.(site);
              return label ? [open(`${on}/${kind}/${site}`, label)] : [];
            }),
          )}
          {onOne(on).map(([window = '', ...rest]) =>
            open([on, window, ...rest].join('/'), windows[window] ?? window),
          )}
        </div>
      </fieldset>
      {(phone || documents.length > 0) && (
        <fieldset className={styles.group}>
          <legend>Or look somewhere else</legend>
          <div className={parts.row}>
            {phone && open(phone, `Mail on ${ticket.caller.name}’s phone`)}
            {documents.map((id) => open(id, run.world.documents?.[id]?.title ?? id))}
          </div>
        </fieldset>
      )}
    </>
  );
}

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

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
      parted.flatMap(([where, what = '', ...rest]) =>
        where === on && windows[what] ? [[what, ...rest]] : [],
      ),
    phone: looks.find((at) => at === 'caller/phone'),
    documents: Object.keys(ticket.healthy.documents ?? {}).filter((id) => looks.includes(id)),
  };
}
