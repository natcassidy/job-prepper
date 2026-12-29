import { type FormEvent, useState } from 'react';
import { isIn, number } from '../../network/address';
import { inUse, recordsOf } from '../../network/flow';
import type { Scope } from '../../network/net';
import parts from '../parts/parts.module.css';
import type { Opened } from './Device';
import { Editor } from './Editor';
import { Field } from './Field';
import styles from './Network.module.css';
import { Table } from './Table';

export function Records({ play, send }: Opened) {
  const { records } = play.net;
  const [chosen, setChosen] = useState<string | null>(null);
  const [ip, setIp] = useState('');
  return (
    <>
      <Table
        name="DNS records"
        heads={['Name', 'Type', 'Address', 'Change']}
        none="It has no records."
        rows={recordsOf(play.net).map(([name, to]) => ({
          key: `${name}${to}`,
          cells: [
            name,
            'A',
            <code key="to">{to}</code>,
            name in records && (
              <button
                key="set"
                type="button"
                className={parts.quietButton}
                aria-expanded={chosen === name}
                onClick={() => {
                  setChosen(chosen === name ? null : name);
                  setIp(to);
                }}
              >
                Change {name}
              </button>
            ),
          ],
        }))}
      />
      {chosen && (
        <Editor key={chosen} name={`Change ${chosen}`} className={styles.chosen}>
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              send({ do: 'record', name: chosen, ip });
            }}
          >
            <Field label={`Address for ${chosen}`} value={ip} set={(to) => setIp(to.trim())} />
            <div>
              <button type="submit" className={parts.button}>
                Save
              </button>
            </div>
          </form>
        </Editor>
      )}
    </>
  );
}

export function Dhcp({ play, send }: Opened) {
  const { scopes, leases } = play.net;
  const [chosen, setChosen] = useState<string | null>(null);
  const scope = scopes.find(({ name }) => name === chosen);
  const used = ({ first, last }: Scope) =>
    leases.filter(({ ip }) => number(ip) >= number(first) && number(ip) <= number(last)).length;
  const size = ({ first, last }: Scope) => number(last) - number(first) + 1;
  return (
    <>
      <Table
        name="DHCP scopes"
        heads={['Scope', 'First address', 'Last address', 'In use', 'Free', 'Change']}
        none="It has no scopes."
        rows={scopes.map((each) => ({
          key: each.name,
          cells: [
            each.name,
            <code key="first">{each.first}</code>,
            <code key="last">{each.last}</code>,
            String(used(each)),
            String(size(each) - used(each)),
            <button
              key="set"
              type="button"
              className={parts.quietButton}
              aria-expanded={chosen === each.name}
              onClick={() => setChosen(chosen === each.name ? null : each.name)}
            >
              Change {each.name}
            </button>,
          ],
        }))}
      />
      {scope && (
        <Editor key={scope.name} name={`Change ${scope.name}`} className={styles.chosen}>
          <Range scope={scope} send={send} />
        </Editor>
      )}
      <h3>Leases</h3>
      {leases.some(({ name }) => name === inUse) && (
        <p>
          {inUse} is an address that this server offered to a computer, which found somebody else
          using it. A computer keeps the address it has when its lease is removed here.
        </p>
      )}
      <Table
        name="Leases"
        heads={['IP address', 'Name', 'MAC address', 'Scope', 'Change']}
        none="Nobody has an address from here."
        rows={leases.map(({ ip, name, mac }) => ({
          key: ip,
          cells: [
            <code key="ip">{ip}</code>,
            name,
            mac && <code key="mac">{mac}</code>,
            scopes.find((each) => isIn(ip, each.network, each.length))?.name ?? '',
            <button
              key="remove"
              type="button"
              className={parts.quietButton}
              onClick={() => send({ do: 'remove lease', ip })}
            >
              Remove {name}
            </button>,
          ],
        }))}
      />
    </>
  );
}

function Range({ scope, send }: { scope: Scope; send: Opened['send'] }) {
  const [first, setFirst] = useState(scope.first);
  const [last, setLast] = useState(scope.last);
  function save(event: FormEvent) {
    event.preventDefault();
    send({ do: 'range', scope: scope.name, first, last });
  }
  return (
    <form className={styles.form} onSubmit={save}>
      <div className={styles.fields}>
        <Field label="First address" value={first} set={(to) => setFirst(to.trim())} />
        <Field label="Last address" value={last} set={(to) => setLast(to.trim())} />
      </div>
      <div>
        <button type="submit" className={parts.button}>
          Save the scope
        </button>
      </div>
    </form>
  );
}
