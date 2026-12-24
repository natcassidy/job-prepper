import type { Action, Ticket } from '../../engine/contract';
import parts from '../parts/parts.module.css';
import { usePlaying } from './context';
import styles from './ticket.module.css';

/**
 * What can be opened besides a console: a browser on the chosen computer, and the team's documents.
 * It comes from every place the ticket ever looks, so it says nothing about which one matters.
 */
export function Places() {
  const { ticket, run, send, on } = usePlaying();
  const { sites, documents, certificates } = places(ticket);
  const vpn = run.world.machines?.[on]?.vpn;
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

  return (
    <fieldset className={styles.group}>
      <legend>Or open something on {run.world.machines?.[on]?.label}</legend>
      <div className={parts.row}>
        {sites.map((site) =>
          open(
            `${on}/browser/${site}`,
            site === 'any-other-site' ? 'A different site' : `https://${site}`,
          ),
        )}
        {vpn && open(`${on}/vpn`, 'VPN settings, and try to connect')}
        {vpn &&
          certificates.map((name) =>
            open(`${on}/certificate/${name}`, `The certificate that ${name} shows`),
          )}
        {documents.map((id) => open(id, run.world.documents?.[id]?.title ?? id))}
      </div>
    </fieldset>
  );
}

function places(ticket: Ticket) {
  const looks = [...ticket.steps.flatMap((step) => step.checks), ...ticket.goal].flatMap(
    ({ action }: { action: Action }) => (action.do === 'look' ? [action.at] : []),
  );
  const sites = looks.flatMap((at) => /^[^/]+\/browser\/(.+)$/.exec(at)?.[1] ?? []);
  const certificates = looks.flatMap((at) => /^[^/]+\/certificate\/(.+)$/.exec(at)?.[1] ?? []);
  return {
    sites: [...new Set(sites)],
    certificates: [...new Set(certificates)],
    documents: Object.keys(ticket.healthy.documents ?? {}).filter((id) => looks.includes(id)),
  };
}
