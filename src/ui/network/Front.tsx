import { useState } from 'react';
import { cableIn, lit } from '../../network/flow';
import { names } from '../../network/names';
import { type DeviceId, type End, healthy, isHost, socketsOf } from '../../network/net';
import parts from '../parts/parts.module.css';
import type { Opened } from './Device';
import styles from './Network.module.css';

/** Where the labels on a cable say it goes, which is right even when the cable has come out. */
const labelled = healthy().cables;
const farFrom = (id: string, device: DeviceId) =>
  labelled[id]?.ends.find((each) => each && each.device !== device)?.device;

/** The sockets of one device, with their lights and whatever is plugged in. */
export function Front({ play, send, open, on }: Opened & { on: DeviceId }) {
  const { net } = play;
  const sockets = socketsOf(net, on);
  const [chosen, setChosen] = useState(sockets.length === 1 ? sockets[0] : undefined);
  const end = chosen ? { device: on, port: chosen } : undefined;
  const loose = Object.entries(net.cables).filter(
    ([id, { ends }]) =>
      ends.includes(null) &&
      labelled[id]?.ends.some((each) => each?.device === on) &&
      !ends.some((each) => each?.device === on),
  );

  return (
    <>
      <div className={styles.plate} data-many={sockets.length > 3}>
        <span className={styles.badge}>{names[on]}</span>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would draw its own box */}
        <div role="group" aria-label={`Sockets on ${names[on]}`} className={styles.sockets}>
          {sockets.map((port) => {
            const [, cable] = cableIn(net, { device: on, port }) ?? [];
            const light = lit(net, { device: on, port });
            return (
              <button
                key={port}
                type="button"
                className={styles.socket}
                data-lit={light}
                aria-pressed={port === chosen}
                onClick={() => setChosen(port)}
              >
                <span>{isHost(on) ? 'Network' : port}</span>
                <svg viewBox="0 0 40 34" width="40" height="34" aria-hidden="true">
                  <path d="M4 4h32v20h-7v6H11v-6H4z" className={styles.hole} />
                  {cable ? (
                    <path d="M11 9h18v25H11z" className={styles.plug} />
                  ) : (
                    <path d="M12 8v5M16 8v5M20 8v5M24 8v5M28 8v5" className={styles.pins} />
                  )}
                </svg>
                <span className={styles.label}>{cable ? cable.label : 'Empty'}</span>
                <span className={styles.light}>{light ? 'Light on' : 'Light off'}</span>
              </button>
            );
          })}
        </div>
      </div>
      {loose.length > 0 && (
        <p>
          Hanging loose beside it: {loose.map(([, { label }]) => `cable ${label}`).join(' and ')}.
        </p>
      )}
      {end && <Socket play={play} send={send} open={open} end={end} />}
      {!end && <p className={parts.quiet}>Choose a socket.</p>}
    </>
  );
}

function Socket({ play, send, open, end }: Opened & { end: End }) {
  const { net } = play;
  const [id = '', cable] = cableIn(net, end) ?? [];
  const far = farFrom(id, end.device);
  const loose = Object.entries(net.cables).filter(([, { ends }]) => ends.includes(null));
  const where = isHost(end.device) ? 'The network socket' : `Port ${end.port}`;
  return (
    <div className={styles.chosen}>
      <h3>{where}</h3>
      {cable ? (
        <>
          <p>
            Cable <b>{cable.label}</b> is plugged in, and the light is{' '}
            {lit(net, end) ? 'on' : 'off'}.{far && ` The label says it runs to ${names[far]}.`}
          </p>
          <div className={parts.row}>
            {far && (
              <button type="button" className={parts.button} onClick={() => open(far, 'box')}>
                Follow the cable to {names[far]}
              </button>
            )}
            <button
              type="button"
              className={parts.button}
              onClick={() => send({ do: 'unplug', end })}
            >
              Take the cable out
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Nothing is plugged in, so the light is off.</p>
          {loose.length > 0 ? (
            <div className={parts.row}>
              {loose.map(([id, each]) => {
                const other = each.ends.find((one) => one !== null);
                return (
                  <button
                    key={id}
                    type="button"
                    className={parts.button}
                    onClick={() => send({ do: 'plug', cable: id, end })}
                  >
                    Plug in the loose end of {each.label}
                    {other && ` (from ${names[other.device]})`}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className={parts.quiet}>There’s no loose cable to put in it.</p>
          )}
        </>
      )}
    </div>
  );
}
