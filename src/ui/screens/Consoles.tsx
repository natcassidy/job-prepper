import { type FormEvent, type ReactNode, useState } from 'react';
import { mask, number } from '../../net/address';
import type { Change } from '../../net/lab';
import type { Net, Scope } from '../../net/net';
import styles from './screens.module.css';

type OnChange = (change: Change) => void;

/** The two panes of every Windows management console: a tree, and what's in the chosen part. */
function Tree({
  name,
  items,
  at,
  onPick,
  children,
}: {
  name: string;
  items: { id: string; label: string; depth: number; only?: true }[];
  at: string;
  onPick: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <div className={styles.console}>
      <ul aria-label={name} className={styles.tree}>
        {items.map(({ id, label, depth, only }) => (
          <li key={id} style={{ paddingLeft: depth * 13 }}>
            {only ? (
              <span>{label}</span>
            ) : (
              <button
                type="button"
                className={styles.branch}
                aria-current={at === id}
                onClick={() => onPick(id)}
              >
                {label}
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className={styles.pane}>{children}</div>
    </div>
  );
}

function Table({ heads, children }: { heads: string[]; children: ReactNode }) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          {heads.map((head) => (
            <th key={head}>{head}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

/** A small form at the bottom of a pane, for one or two values. */
function Edit({
  title,
  fields,
  said,
  onSave,
  onClose,
}: {
  title: string;
  fields: { label: string; value: string }[];
  said?: string | undefined;
  onSave: (values: string[]) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState(fields.map(({ value }) => value));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(values);
  };
  return (
    <form className={styles.edit} onSubmit={submit}>
      <strong>{title}</strong>
      <div className={styles.fields}>
        {fields.map(({ label }, i) => (
          <label key={label}>
            <span>{label}</span>
            <input
              className={styles.field}
              value={values[i]}
              onChange={(event) =>
                setValues(values.map((value, at) => (at === i ? event.target.value.trim() : value)))
              }
              spellCheck={false}
              autoComplete="off"
            />
          </label>
        ))}
      </div>
      <p role="alert" className={styles.wrong}>
        {said}
      </p>
      <div className={styles.buttons}>
        <button type="submit" className={styles.button} data-main>
          OK
        </button>
        <button type="button" className={styles.button} onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  );
}

/** When a computer last wrote its own record. DNS keeps only the date and the hour. */
const refreshed = (() => {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  return now.toLocaleString('en-US').replace(',', '');
})();

export function DnsManager({
  net,
  said,
  onChange,
}: {
  net: Net;
  said: string | undefined;
  onChange: OnChange;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const short = (name: string) => name.replace(/\.centre\.test$/, '');
  const records = Object.entries(net.records).sort(([a], [b]) => a.localeCompare(b));
  const fresh = net.leases.filter(({ mac }) => mac);
  return (
    <Tree
      name="DNS"
      at="zone"
      onPick={() => {}}
      items={[
        { id: 'dns', label: 'DNS', depth: 0, only: true },
        { id: 'server', label: 'DNS01', depth: 1, only: true },
        { id: 'forward', label: 'Forward Lookup Zones', depth: 2, only: true },
        { id: 'zone', label: 'centre.test', depth: 3 },
      ]}
    >
      <Table heads={['Name', 'Type', 'Data', 'Timestamp']}>
        {records.map(([name, ip]) => (
          <tr key={name}>
            <td>
              <button type="button" className={styles.cell} onClick={() => setOpen(name)}>
                {short(name)}
              </button>
            </td>
            <td>Host (A)</td>
            <td>{ip}</td>
            <td>static</td>
          </tr>
        ))}
        {fresh.map(({ name, ip }) => (
          <tr key={`${name} ${ip}`}>
            <td>{name.toLowerCase()}</td>
            <td>Host (A)</td>
            <td>{ip}</td>
            <td>{refreshed}</td>
          </tr>
        ))}
      </Table>
      {open && (
        <Edit
          key={open}
          title={`${short(open)} Properties`}
          fields={[{ label: 'IP address:', value: net.records[open] ?? '' }]}
          said={said}
          onSave={([ip = '']) => onChange({ do: 'record', name: open, ip })}
          onClose={() => setOpen(null)}
        />
      )}
    </Tree>
  );
}

type Part = 'pool' | 'leases' | 'options';

export function Dhcp({
  net,
  said,
  onChange,
}: {
  net: Net;
  said: string | undefined;
  onChange: OnChange;
}) {
  const [at, setAt] = useState('Room 12/leases');
  const [editing, setEditing] = useState(false);
  const [name = '', part = 'leases'] = at.split('/') as [string, Part];
  const scope = net.scopes.find((each) => each.name === name) as Scope;
  const inScope = net.leases
    .filter(({ ip }) => ip.startsWith(scope.network.replace(/\d+$/, '')))
    .sort((a, b) => number(a.ip) - number(b.ip));
  const size = number(scope.last) - number(scope.first) + 1;
  const pick = (id: string) => {
    setAt(id);
    setEditing(false);
  };
  return (
    <Tree
      name="DHCP"
      at={at}
      onPick={pick}
      items={[
        { id: 'dhcp', label: 'DHCP', depth: 0, only: true },
        { id: 'server', label: 'dns01.centre.test', depth: 1, only: true },
        { id: 'ipv4', label: 'IPv4', depth: 2, only: true },
        ...net.scopes.flatMap(({ name: each, network }) => [
          { id: each, label: `Scope [${network}] ${each}`, depth: 3, only: true as const },
          { id: `${each}/pool`, label: 'Address Pool', depth: 4 },
          { id: `${each}/leases`, label: 'Address Leases', depth: 4 },
          { id: `${each}/options`, label: 'Scope Options', depth: 4 },
        ]),
      ]}
    >
      {part === 'pool' && (
        <Table heads={['Start IP Address', 'End IP Address', 'Description']}>
          <tr>
            <td>{scope.first}</td>
            <td>{scope.last}</td>
            <td>Address range for distribution</td>
          </tr>
        </Table>
      )}
      {part === 'leases' && (
        <Table heads={['Client IP Address', 'Name', 'Unique ID', 'Change']}>
          {inScope.map(({ ip, name: who, mac }) => (
            <tr key={ip}>
              <td>{ip}</td>
              <td>{who}</td>
              <td>{mac.replaceAll('-', '').toLowerCase()}</td>
              <td>
                <button
                  type="button"
                  className={styles.small}
                  aria-label={`Delete the lease of ${ip}`}
                  onClick={() => onChange({ do: 'remove lease', ip })}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {part === 'options' && (
        <Table heads={['Option Name', 'Value']}>
          <tr>
            <td>003 Router</td>
            <td>{scope.gateway}</td>
          </tr>
          <tr>
            <td>006 DNS Servers</td>
            <td>{scope.dns}</td>
          </tr>
          <tr>
            <td>015 DNS Domain Name</td>
            <td>centre.test</td>
          </tr>
        </Table>
      )}
      {part === 'leases' ? (
        <p className={styles.count}>
          {inScope.length} leases. The pool has {size} addresses.
        </p>
      ) : editing ? (
        <Edit
          key={at}
          title={part === 'pool' ? `Scope ${name} Properties` : 'Scope Options'}
          fields={
            part === 'pool'
              ? [
                  { label: 'Start IP address:', value: scope.first },
                  { label: 'End IP address:', value: scope.last },
                ]
              : [
                  { label: '003 Router:', value: scope.gateway },
                  { label: '006 DNS Servers:', value: scope.dns },
                ]
          }
          said={said}
          onSave={([one = '', two = '']) =>
            onChange(
              part === 'pool'
                ? { do: 'range', scope: name, first: one, last: two }
                : { do: 'options', scope: name, gateway: one, dns: two },
            )
          }
          onClose={() => setEditing(false)}
        />
      ) : (
        <div className={styles.buttons}>
          <button type="button" className={styles.button} onClick={() => setEditing(true)}>
            {part === 'pool' ? 'Properties' : 'Configure Options'}
          </button>
        </div>
      )}
    </Tree>
  );
}

const anywhere = (list: string[]) => (list.length === 0 ? 'any' : list.join('\n'));
const pages = ['Rules', 'Routes', 'Interfaces', 'Log'] as const;

/** The firewall is managed on a web page of its own. Every maker's looks different, and has these. */
export function Firewall({
  net,
  said,
  onChange,
}: {
  net: Net;
  said: string | undefined;
  onChange: OnChange;
}) {
  const [page, setPage] = useState<(typeof pages)[number]>('Rules');
  const [adding, setAdding] = useState(false);
  const { interfaces, routes } = net.routers.fw01;
  return (
    <div className={styles.web}>
      <nav aria-label="fw01">
        <strong>fw01</strong>
        {pages.map((each) => (
          <button
            key={each}
            type="button"
            className={styles.section}
            aria-current={page === each}
            onClick={() => setPage(each)}
          >
            {each}
          </button>
        ))}
      </nav>
      <div className={styles.pane}>
        <h2>{page}</h2>
        {page === 'Rules' && (
          <Table heads={['#', 'Rule', 'From', 'To', 'Service', 'Action', 'On', 'Order']}>
            {net.rules.map((rule, i) => (
              <tr key={rule.name} data-off={rule.on ? undefined : ''}>
                <td>{i + 1}</td>
                <td>{rule.name}</td>
                <td className={styles.addresses}>{anywhere(rule.from)}</td>
                <td className={styles.addresses}>{anywhere(rule.to)}</td>
                <td>{rule.service === 'Any' ? 'any' : rule.service}</td>
                <td data-allow={rule.allow}>{rule.allow ? 'Allow' : 'Block'}</td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Rule ${rule.name}`}
                    checked={rule.on}
                    onChange={(event) => onChange({ do: 'rule', at: i, on: event.target.checked })}
                  />
                </td>
                <td className={styles.order}>
                  {([-1, 1] as const).map((by) => (
                    <button
                      key={by}
                      type="button"
                      className={styles.small}
                      aria-label={`Move ${rule.name} ${by < 0 ? 'up' : 'down'}`}
                      disabled={by < 0 ? i === 0 : i === net.rules.length - 1}
                      onClick={() => onChange({ do: 'move rule', at: i, by })}
                    >
                      {by < 0 ? '↑' : '↓'}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
            <tr>
              <td />
              <td>Everything else</td>
              <td>any</td>
              <td>any</td>
              <td>any</td>
              <td data-allow="false">Block</td>
              <td />
              <td />
            </tr>
          </Table>
        )}
        {page === 'Routes' && (
          <>
            <Table heads={['Network', 'Mask', 'Gateway', 'Change']}>
              {interfaces.map(({ name, ip, length }) => (
                <tr key={name}>
                  <td>{ip.replace(/\d+$/, '0')}</td>
                  <td>{mask(length)}</td>
                  <td>connected, {name}</td>
                  <td />
                </tr>
              ))}
              {routes.map(({ to, length, via }, i) => (
                <tr key={`${to}/${length}`}>
                  <td>{to}</td>
                  <td>{mask(length)}</td>
                  <td>{via}</td>
                  <td>
                    <button
                      type="button"
                      className={styles.small}
                      aria-label={`Delete the route to ${to}`}
                      onClick={() => onChange({ do: 'remove route', at: i })}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
            {adding ? (
              <Edit
                title="Add a static route"
                fields={[
                  { label: 'Network:', value: '' },
                  { label: 'Prefix length:', value: '24' },
                  { label: 'Gateway:', value: '' },
                ]}
                said={said}
                onSave={([to = '', length = '', via = '']) =>
                  onChange({ do: 'add route', to, length: Number(length), via })
                }
                onClose={() => setAdding(false)}
              />
            ) : (
              <div className={styles.buttons}>
                <button type="button" className={styles.button} onClick={() => setAdding(true)}>
                  Add a route
                </button>
              </div>
            )}
          </>
        )}
        {page === 'Interfaces' && (
          <Table heads={['Port', 'Name', 'Address', 'MAC']}>
            {interfaces.map(({ name, port, ip, length, mac }) => (
              <tr key={name}>
                <td>{port}</td>
                <td>{name}</td>
                <td>
                  {ip}/{length}
                </td>
                <td>{mac}</td>
              </tr>
            ))}
          </Table>
        )}
        {page === 'Log' &&
          (net.blocked.length === 0 ? (
            <p>Nothing blocked.</p>
          ) : (
            <Table heads={['Action', 'From', 'To', 'Service', 'Rule']}>
              {net.blocked.map(({ from, to, service, rule }, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: two attempts can be the same in every way
                <tr key={i}>
                  <td data-allow="false">Block</td>
                  <td>{from}</td>
                  <td>{to}</td>
                  <td>{service}</td>
                  <td>{rule}</td>
                </tr>
              ))}
            </Table>
          ))}
      </div>
    </div>
  );
}
