import { type FormEvent, useId, useState } from 'react';
import { lengthOf, mask } from '../../network/address';
import { using } from '../../network/flow';
import { type HostId, site } from '../../network/net';
import parts from '../parts/parts.module.css';
import output from '../ticket/Output.module.css';
import type { Opened } from './Device';
import { Field } from './Field';
import styles from './Network.module.css';

/** The site as it opens on this computer, or what the browser says instead. */
export function Browser({ play, send, on }: Opened & { on: HostId }) {
  const page = play.pages[on];
  return (
    <>
      <div>
        <button type="button" className={parts.button} onClick={() => send({ do: 'browse', on })}>
          Open {site}
        </button>
      </div>
      <div role="status">
        {page && (
          <div className={output.browser}>
            <p className={output.address}>https://{site}</p>
            <div className={output.sheet}>
              <p className={output.title}>{page.title}</p>
              {page.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {page.code && <p className={output.code}>{page.code}</p>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const empty = { ip: '', mask: '255.255.255.0', gateway: '', dns: '' };

/** As in Windows' own settings: automatic, or manual with four things to fill in. */
export function NetworkSettings({ play, send, on }: Opened & { on: HostId }) {
  const { net } = play;
  const { typed } = net.hosts[on];
  const now = using(net, on);
  const start = typed ?? (now && !now.itself ? now : undefined);
  const id = useId();
  const [manual, setManual] = useState(!!typed);
  const [form, setForm] = useState(
    start
      ? { ip: start.ip, mask: mask(start.length), gateway: start.gateway, dns: start.dns }
      : empty,
  );
  const [wrong, setWrong] = useState('');
  const field = (name: keyof typeof form) => ({
    value: form[name],
    set: (value: string) => setForm((all) => ({ ...all, [name]: value.trim() })),
  });

  function save(event: FormEvent) {
    event.preventDefault();
    const length = lengthOf(form.mask);
    setWrong('');
    if (!manual) return send({ do: 'settings', on, typed: null });
    if (!length) return setWrong('That isn’t a subnet mask. 255.255.255.0 is the usual one here.');
    const { ip, gateway, dns } = form;
    send({ do: 'settings', on, typed: { ip, length, gateway, dns } });
  }

  return (
    <form className={styles.form} onSubmit={save}>
      <p>
        Now: <b>{typed ? 'Manual' : 'Automatic (DHCP)'}</b>
      </p>
      <fieldset>
        <legend>IP assignment</legend>
        {[false, true].map((each) => (
          <label key={String(each)} className={styles.choice}>
            <input
              type="radio"
              name={id}
              checked={manual === each}
              onChange={() => setManual(each)}
            />
            {each ? 'Manual' : 'Automatic (DHCP)'}
          </label>
        ))}
      </fieldset>
      {manual && (
        <>
          <div className={styles.fields}>
            <Field label="IP address" {...field('ip')} />
            <Field label="Subnet mask" {...field('mask')} />
            <Field label="Gateway" {...field('gateway')} />
            <Field label="Preferred DNS" {...field('dns')} />
          </div>
          <p className={parts.quiet}>
            The subnet mask says which addresses are on this computer’s own network. The gateway has
            to be one of them, because everything else goes through it.
          </p>
        </>
      )}
      <div>
        <button type="submit" className={parts.button}>
          Save
        </button>
      </div>
      <p role="alert">{wrong}</p>
    </form>
  );
}
