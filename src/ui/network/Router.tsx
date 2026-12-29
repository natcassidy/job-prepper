import { type FormEvent, useState } from 'react';
import { arpTable, routes, unused } from '../../network/flow';
import { names } from '../../network/names';
import type { RouterId } from '../../network/net';
import parts from '../parts/parts.module.css';
import type { Opened } from './Device';
import { Field } from './Field';
import styles from './Network.module.css';
import { Table } from './Table';

type On = Opened & { on: RouterId };

/** Its own networks, and the ones it has been told about. */
export function RouteTable({ play, send, on }: On) {
  const { net } = play;
  const [form, setForm] = useState({ to: '', length: '24', via: '' });
  const field = (name: keyof typeof form) => ({
    value: form[name],
    set: (value: string) => setForm((all) => ({ ...all, [name]: value.trim() })),
  });
  const told = net.routers[on].routes;
  const waiting = unused(net, on);
  const remove = (to: string, length: number) => (
    <button
      key="remove"
      type="button"
      className={parts.quietButton}
      onClick={() =>
        send({
          do: 'remove route',
          on,
          at: told.findIndex((each) => each.to === to && each.length === length),
        })
      }
    >
      Remove {to}/{length}
    </button>
  );

  function add(event: FormEvent) {
    event.preventDefault();
    const { to, via } = form;
    const length = Number.parseInt(/^\/?(\d+)$/.exec(form.length)?.[1] ?? '', 10);
    send({ do: 'add route', on, to, length, via });
  }

  return (
    <>
      <Table
        name="Route table"
        heads={['Network', 'Next hop', 'Interface', 'Type', 'Change']}
        none="It has no routes, because nothing is connected."
        rows={routes(net, on).map(({ to, length, via, out, kind }) => ({
          key: `${to}/${length}`,
          cells: [
            <code key="to">
              {to}/{length}
            </code>,
            via ? <code key="via">{via}</code> : 'None, it’s right here',
            out.name,
            kind === 'connected' ? `Connected, as ${out.ip}` : 'Static',
            kind === 'static' && remove(to, length),
          ],
        }))}
      />
      {waiting.length > 0 && (
        <div className={styles.waiting}>
          <h3>Set, and not in use</h3>
          <p>
            A route is only in the table while its next hop is on a network that {names[on]} is
            connected to. Look at the lights on its ports.
          </p>
          <ul>
            {waiting.map(({ to, length, via }) => (
              <li key={`${to}/${length}`}>
                <code>
                  {to}/{length}
                </code>{' '}
                by way of <code>{via}</code> {remove(to, length)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <form className={styles.form} onSubmit={add}>
        <h3>Add a static route</h3>
        <div className={styles.fields}>
          <Field label="Network" {...field('to')} />
          <Field label="Prefix length" short {...field('length')} />
          <Field label="Next hop" {...field('via')} />
        </div>
        <p className={parts.quiet}>
          The prefix length says how much of the address is the network. With 24, which is the mask
          255.255.255.0, it’s the first three numbers, and the last one is 0. A length of 30 leaves
          room for only two devices, which is all that a cable between two routers needs.
        </p>
        <div>
          <button type="submit" className={parts.button}>
            Add it
          </button>
        </div>
      </form>
    </>
  );
}

export function ArpTable({ play, on }: On) {
  return (
    <Table
      name="ARP table"
      heads={['IP address', 'MAC address', 'Interface']}
      none="It hasn’t talked to anyone lately."
      rows={arpTable(play.net, on).map(({ ip, mac, on: out }) => ({
        key: ip,
        cells: [<code key="ip">{ip}</code>, <code key="mac">{mac}</code>, out],
      }))}
    />
  );
}

export function PingFrom({ play, send, on }: On) {
  const [to, setTo] = useState('');
  return (
    <>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (to) send({ do: 'ping', on, to });
        }}
      >
        <Field label="Address" value={to} set={(value) => setTo(value.trim())} />
        <div>
          <button type="submit" className={parts.button}>
            Ping it from {names[on]}
          </button>
        </div>
      </form>
      <div role="status">
        <Table
          name="Results"
          heads={['To', 'Result']}
          none="Nothing tried yet."
          rows={(play.pings[on] ?? []).map(({ to: tried, says }, i, all) => ({
            key: String(all.length - i),
            cells: [<code key="to">{tried}</code>, says],
          }))}
        />
      </div>
    </>
  );
}

const list = (networks: string[]) =>
  networks.length === 0
    ? 'Any'
    : networks.map((each) => (
        <code key={each} className={styles.each}>
          {each.replace('/32', '')}
        </code>
      ));

export function Rules({ play, send }: Opened) {
  const { rules } = play.net;
  return (
    <Table
      name="Firewall rules"
      heads={['Order', 'Name', 'Source', 'Destination', 'Service', 'Action', 'Change']}
      none="It has no rules, so it denies everything."
      rows={[
        ...rules.map(({ name, from, to, service, allow, on }, at) => ({
          key: name,
          quiet: !on,
          cells: [
            String(at + 1),
            name,
            list(from),
            list(to),
            service === 'HTTPS' ? 'HTTPS (TCP 443)' : service,
            `${allow ? 'Allow' : 'Deny'}${on ? '' : ' (off)'}`,
            <span key="set" className={styles.controls}>
              <button
                type="button"
                className={parts.quietButton}
                onClick={() => send({ do: 'rule', at, on: !on })}
              >
                Turn {on ? 'off' : 'on'}
                <span className={parts.hidden}> {name}</span>
              </button>
              {at > 0 && (
                <button
                  type="button"
                  className={parts.quietButton}
                  onClick={() => send({ do: 'move rule', at, by: -1 })}
                >
                  Up<span className={parts.hidden}>, {name}</span>
                </button>
              )}
              {at < rules.length - 1 && (
                <button
                  type="button"
                  className={parts.quietButton}
                  onClick={() => send({ do: 'move rule', at, by: 1 })}
                >
                  Down<span className={parts.hidden}>, {name}</span>
                </button>
              )}
            </span>,
          ],
        })),
        {
          key: 'otherwise',
          cells: ['Last', 'Everything else', 'Any', 'Any', 'Any', 'Deny', ''],
        },
      ]}
    />
  );
}

export function BlockedTraffic({ play }: Opened) {
  return (
    <Table
      name="Blocked traffic"
      heads={['Source', 'Destination', 'Service', 'Denied by']}
      none="It hasn’t denied anything lately."
      rows={play.net.blocked.map(({ from, to, service, rule }, i, all) => ({
        key: String(all.length - i),
        cells: [<code key="from">{from}</code>, <code key="to">{to}</code>, service, rule],
      }))}
    />
  );
}
