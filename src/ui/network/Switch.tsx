import { useState } from 'react';
import { lit, macTable } from '../../network/flow';
import { sayVlans, vlanNames } from '../../network/play';
import parts from '../parts/parts.module.css';
import type { Opened } from './Device';
import { Editor } from './Editor';
import styles from './Network.module.css';
import { Table } from './Table';

const named = (vlan: number) => vlanNames.find(({ id }) => id === vlan)?.name ?? '';

/** The switch's own list of ports, and how each one is set. */
export function Ports({ play, send }: Opened) {
  const { net } = play;
  const [chosen, setChosen] = useState<string | null>(null);
  const port = chosen ? net.ports[chosen] : undefined;
  return (
    <>
      <Table
        name="Ports"
        heads={['Port', 'Name', 'Status', 'VLAN', 'Change']}
        none="It has no ports."
        rows={Object.entries(net.ports).map(([id, { name, on, trunk, vlan }]) => ({
          key: id,
          quiet: !on,
          cells: [
            id,
            name,
            !on
              ? 'Turned off'
              : lit(net, { device: 'sw01', port: id })
                ? 'Connected'
                : 'Not connected',
            trunk ? `Trunk: ${sayVlans(trunk)}` : `${vlan} (${named(vlan)})`,
            <button
              key="set"
              type="button"
              className={parts.quietButton}
              aria-expanded={chosen === id}
              onClick={() => setChosen(chosen === id ? null : id)}
            >
              Change port {id}
            </button>,
          ],
        }))}
      />
      {chosen && port && (
        <Editor key={chosen} name={`Port ${chosen}`} className={styles.chosen}>
          <h3>Port {chosen}</h3>
          <div className={parts.row}>
            <button
              type="button"
              className={parts.button}
              onClick={() => send({ do: 'port', port: chosen, set: { on: !port.on } })}
            >
              Turn it {port.on ? 'off' : 'on'}
            </button>
          </div>
          {port.trunk ? (
            <fieldset>
              <legend>Trunk: the VLANs it carries</legend>
              {vlanNames.map(({ id, name }) => {
                const carried = port.trunk ?? [];
                const has = carried.includes(id);
                return (
                  <label key={id} className={styles.choice}>
                    <input
                      type="checkbox"
                      checked={has}
                      onChange={() =>
                        send({
                          do: 'port',
                          port: chosen,
                          set: {
                            trunk: has ? carried.filter((each) => each !== id) : [...carried, id],
                          },
                        })
                      }
                    />
                    {id} ({name})
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <fieldset>
              <legend>Access port: the VLAN it’s in</legend>
              {vlanNames.map(({ id, name }) => (
                <label key={id} className={styles.choice}>
                  <input
                    type="radio"
                    name={`vlan${chosen}`}
                    checked={port.vlan === id}
                    onChange={() => send({ do: 'port', port: chosen, set: { vlan: id } })}
                  />
                  {id} ({name})
                </label>
              ))}
            </fieldset>
          )}
        </Editor>
      )}
    </>
  );
}

/** Which MAC address was heard on which port. */
export function Remembered({ play }: Opened) {
  return (
    <Table
      name="MAC address table"
      heads={['VLAN', 'MAC address', 'Port']}
      none="It hasn’t heard from anything."
      rows={macTable(play.net).map(({ vlan, mac, port }) => ({
        key: `${port}${vlan}${mac}`,
        cells: [`${vlan} (${named(vlan)})`, <code key="mac">{mac}</code>, port],
      }))}
    />
  );
}
