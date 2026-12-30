import { type FormEvent, useId, useState } from 'react';
import { lengthOf, mask } from '../../net/address';
import { lit, using } from '../../net/flow';
import type { Change } from '../../net/lab';
import { type HostId, type Net, nic } from '../../net/net';
import styles from './screens.module.css';

/** Network Connections: the card, whether it has a link, and the way to its settings. */
export function Connections({
  net,
  on,
  onOpen,
}: {
  net: Net;
  on: HostId;
  onOpen: (window: 'details' | 'ipv4') => void;
}) {
  const now = using(net, on);
  const state = !lit(net, nic(on))
    ? 'Network cable unplugged'
    : !now || now.itself
      ? 'Unidentified network'
      : 'centre.test';
  return (
    <div className={styles.folder}>
      <div className={styles.card}>
        <svg viewBox="0 0 48 40" aria-hidden="true">
          <rect x={14} y={3} width={30} height={21} rx={2} fill="#3a78b8" stroke="#1d3f63" />
          <rect x={5} y={12} width={30} height={21} rx={2} fill="#5da0e0" stroke="#1d3f63" />
          {state === 'Network cable unplugged' ? (
            <path d="M31 25l12 12M43 25l-12 12" stroke="#c42b1c" strokeWidth={4} />
          ) : (
            <path d="M29 36h15M36 36v-7" stroke="#2f9e57" strokeWidth={4} />
          )}
        </svg>
        <p>
          <strong>Ethernet</strong>
          <span>{state}</span>
          <span>Gigabit Ethernet Adapter</span>
        </p>
      </div>
      <div className={styles.buttons}>
        <button type="button" className={styles.button} onClick={() => onOpen('details')}>
          Status and details
        </button>
        <button type="button" className={styles.button} onClick={() => onOpen('ipv4')}>
          Properties: IPv4
        </button>
      </div>
    </div>
  );
}

/** Network Connection Details. */
export function Details({ net, on }: { net: Net; on: HostId }) {
  const now = using(net, on);
  const { mac, typed } = net.hosts[on];
  const rows: [string, string][] = [
    ['Connection-specific DNS Suffix', now && !now.itself && !typed ? 'centre.test' : ''],
    ['Description', 'Gigabit Ethernet Adapter'],
    ['Physical Address', mac],
    ['DHCP Enabled', typed ? 'No' : 'Yes'],
    ...(now
      ? ([
          [now.itself ? 'Autoconfiguration IPv4 Address' : 'IPv4 Address', now.ip],
          ['IPv4 Subnet Mask', mask(now.length)],
          ['IPv4 Default Gateway', now.gateway],
          ['IPv4 DNS Server', now.dns],
        ] as [string, string][])
      : []),
  ];
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Property</th>
          <th>Value</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name}>
            <td>{name}</td>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const blank = { ip: '', wide: '', gateway: '', dns: '' };

/** Internet Protocol Version 4 (TCP/IPv4) Properties, the window everyone in IT knows by heart. */
export function Ipv4({
  net,
  on,
  said,
  onChange,
  onClose,
}: {
  net: Net;
  on: HostId;
  said: string | undefined;
  onChange: (change: Change) => void;
  onClose: () => void;
}) {
  const { typed } = net.hosts[on];
  const [auto, setAuto] = useState(!typed);
  const [form, setForm] = useState(
    typed
      ? { ip: typed.ip, wide: mask(typed.length), gateway: typed.gateway, dns: typed.dns }
      : blank,
  );
  const [wrong, setWrong] = useState('');
  const id = useId();
  const field = (name: keyof typeof blank, label: string) => (
    <label key={name}>
      <span>{label}</span>
      <input
        className={styles.field}
        value={auto ? '' : form[name]}
        disabled={auto}
        onChange={(event) => setForm({ ...form, [name]: event.target.value.trim() })}
        spellCheck={false}
        autoComplete="off"
      />
    </label>
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setWrong('');
    if (auto) {
      onChange({ do: 'settings', on, typed: null });
      onClose();
      return;
    }
    const length = lengthOf(form.wide);
    if (length === undefined || length === 0) {
      setWrong('The subnet mask isn’t valid. Most networks here use 255.255.255.0.');
      return;
    }
    onChange({
      do: 'settings',
      on,
      typed: { ip: form.ip, length, gateway: form.gateway, dns: form.dns },
    });
  };
  return (
    <form className={styles.dialog} onSubmit={submit}>
      <p>
        You can get IP settings assigned automatically if your network supports this capability.
        Otherwise, you need to ask your network administrator for the appropriate IP settings.
      </p>
      <label className={styles.radio}>
        <input type="radio" name={id} checked={auto} onChange={() => setAuto(true)} />
        Obtain an IP address automatically
      </label>
      <label className={styles.radio}>
        <input type="radio" name={id} checked={!auto} onChange={() => setAuto(false)} />
        Use the following IP address:
      </label>
      <div className={styles.fields}>
        {field('ip', 'IP address:')}
        {field('wide', 'Subnet mask:')}
        {field('gateway', 'Default gateway:')}
        {field('dns', 'Preferred DNS server:')}
      </div>
      <p role="alert" className={styles.wrong}>
        {wrong || said}
      </p>
      <div className={styles.buttons}>
        <button type="submit" className={styles.button} data-main>
          OK
        </button>
        <button type="button" className={styles.button} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
