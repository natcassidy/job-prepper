import { useState } from 'react';
import { calls, isCall, lookAround } from '../../network/calls';
import type { DeviceId } from '../../network/net';
import { act, begin, type Do, faultOf, leftOver, nextAfter, type Play } from '../../network/play';
import { keepCall } from '../../progress/store';
import { Icon } from '../parts/Icon';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { Standing } from '../parts/Standing';
import { TermText } from '../parts/TermText';
import { store, useProgress } from '../progress';
import { Device } from './Device';
import styles from './Network.module.css';
import { Plan } from './Plan';

export function Network({ id }: { id?: string | undefined }) {
  return id && isCall(id) ? <Playing key={id} call={id} /> : <List />;
}

function List() {
  const { network = {} } = useProgress().saved;
  const status = (id: string) => {
    const done = network[id];
    return !done ? 'Not started' : done.helped ? 'Done with help' : 'Done alone';
  };
  const fresh = Object.keys(network).length === 0;
  return (
    <>
      <Page title="The network">
        <p className={parts.reading}>
          Three computers, a switch, a router, a firewall and two servers. Open any of them to see
          the box itself, with its lights and cables, or what you’d pull up on your own screen: its
          tables, its settings, a command line. Everything on it can be changed, and a change really
          counts.
        </p>
        <div className={parts.offer}>
          <div>
            <h2>Look around first</h2>
            <p className={parts.quiet}>
              Nothing is wrong here. See what each device shows when it’s healthy, and break things
              if you like.
            </p>
          </div>
          <a className={fresh ? parts.mainButton : parts.button} href={`#network/${lookAround}`}>
            Look around
          </a>
        </div>
      </Page>
      <section aria-labelledby="calls" className={styles.calls}>
        <h2 id="calls">Something’s wrong</h2>
        <p className={parts.quiet}>
          Same network, one fault each. Nobody tells you where to look. Find it, put it right, and
          open the site again on a computer where it didn’t.
        </p>
        <ol>
          {calls.map((call) => (
            <li key={call.id}>
              <div>
                <a href={`#network/${call.id}`}>{call.title}</a>
                <p className={parts.quiet}>{call.who}</p>
              </div>
              <Standing status={status(call.id)} />
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

/** Calls that are open, for as long as the tab is. */
const open = new Map<string, Play>();

function Playing({ call }: { call: string }) {
  const [play, setPlay] = useState(() => open.get(call) ?? begin(call));
  const [device, setDevice] = useState<DeviceId | null>(null);
  const [tabs, setTabs] = useState<Partial<Record<DeviceId, string>>>({});

  function put(next: Play) {
    open.set(call, next);
    setPlay(next);
  }

  function send(action: Do) {
    const next = act(play, action);
    put(next);
    if (next.closed && !play.closed) {
      store.update(keepCall(call, new Date().toISOString(), next.hints > 0));
      // After the screen has changed, so there's something to move to.
      setTimeout(() => document.getElementById('closed')?.focus());
      return;
    }
    // A button can go away by being used, such as the one that takes a cable out.
    setTimeout(() => {
      if (document.activeElement === document.body) document.getElementById('says')?.focus();
    });
  }

  /** Opens a device, on one of its pages if that's asked for. */
  function show(to: DeviceId, tab?: string) {
    setDevice(to);
    if (tab) setTabs((all) => ({ ...all, [to]: tab }));
    setTimeout(() => {
      const heading = document.getElementById('device');
      heading?.focus({ preventScroll: true });
      heading?.closest('section')?.scrollIntoView({ block: 'nearest' });
    });
  }

  const info = calls.find(({ id }) => id === call);
  const fault = faultOf(call);
  const again = () => {
    put(begin(call));
    setDevice(null);
    setTimeout(() => document.querySelector('h1')?.focus());
  };
  return (
    <Page
      title={info?.title ?? 'Look around'}
      beside={
        <a className={styles.back} href="#network">
          All calls
        </a>
      }
    >
      {info && fault && (
        <figure className={styles.caller}>
          <blockquote>“{fault.says}”</blockquote>
          <figcaption>{info.who}</figcaption>
        </figure>
      )}
      {play.closed && <Closed play={play} />}
      <Plan play={play} chosen={device} open={show} />
      <div className={styles.under}>
        <div className={styles.work}>
          {device ? (
            <Device
              key={device}
              play={play}
              id={device}
              tab={tabs[device]}
              setTab={(tab) => setTabs((all) => ({ ...all, [device]: tab }))}
              send={send}
              open={show}
            />
          ) : (
            <p className={styles.empty}>
              Choose a device on the plan to open it.
              {info && ' The computer the caller is on is a good place to start.'}
            </p>
          )}
        </div>
        <Aside play={play} send={send} again={again} />
      </div>
    </Page>
  );
}

function Aside(props: { play: Play; send: (action: Do) => void; again: () => void }) {
  const { play, send, again } = props;
  const fault = faultOf(play.call);
  return (
    <aside className={styles.aside} aria-label="Help and changes">
      <p role="status" className={styles.still}>
        {play.still}
      </p>
      <Method />
      {fault && !play.closed && (
        <section>
          <button
            type="button"
            className={parts.button}
            disabled={play.hints === 3}
            onClick={() => send({ do: 'hint' })}
          >
            {play.hints === 0 ? 'Hint' : `Hint ${Math.min(3, play.hints + 1)} of 3`}
          </button>
          <div role="status">
            <ol className={styles.hints}>
              {fault.hints.slice(0, play.hints).map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ol>
          </div>
          {play.hints === 0 && <p className={parts.quiet}>The third one gives it away.</p>}
        </section>
      )}
      {play.changed.length > 0 && (
        <section>
          <h2>What you’ve changed</h2>
          <ol className={styles.changed}>
            {play.changed.map((each, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: it only ever grows
              <li key={i}>{each}</li>
            ))}
          </ol>
          <button type="button" className={parts.quietButton} onClick={again}>
            Put everything back and start again
          </button>
        </section>
      )}
    </aside>
  );
}

/** Where to look, nearest first. The same words for every call, so they give nothing away. */
const method: { ask: string; how: string }[] = [
  { ask: 'Is it plugged in?', how: 'The light at the back, or ipconfig.' },
  {
    ask: 'Has it got a proper address, and a gateway?',
    how: 'ipconfig. Compare it with a computer that works.',
  },
  {
    ask: 'Do its neighbour and its gateway answer?',
    how: 'ping, one after the other. PCs answer here. Elsewhere, Windows’ own firewall often stops that.',
  },
  {
    ask: 'How far does it get after that?',
    how: 'tracert. Then the route table where the replies stop, and the one after it.',
  },
  { ask: 'Does the name turn into an address?', how: 'nslookup.' },
  {
    ask: 'Is it let in at the end?',
    how: 'Test-NetConnection with -Port 443. Then the firewall’s rules.',
  },
];

function Method() {
  return (
    <details className={styles.method} open>
      <summary>Not sure where to look? Work outwards</summary>
      <ol>
        {method.map(({ ask, how }) => (
          <li key={ask}>
            <b>{ask}</b> <TermText>{how}</TermText>
          </li>
        ))}
      </ol>
      <p className={parts.quiet}>The first no is the one to follow.</p>
    </details>
  );
}

function Closed({ play }: { play: Play }) {
  const { network = {} } = useProgress().saved;
  const fault = faultOf(play.call);
  if (!fault) return null;
  const next = nextAfter(play.call, (id) => id in network);
  const left = leftOver(play.net);
  return (
    <section aria-labelledby="closed" className={styles.closed}>
      <h2 id="closed" tabIndex={-1}>
        <Icon name="working" /> The site opens again, for everyone
      </h2>
      <p>{fault.was}</p>
      <h3>A short way to it</h3>
      <ol>
        {fault.trail.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <h3>So it doesn’t happen again</h3>
      <p>{fault.prevent}</p>
      {left.length > 0 && (
        <>
          <h3>Still worth tidying up</h3>
          <ul>
            {left.map((each) => (
              <li key={each}>{each}</li>
            ))}
          </ul>
        </>
      )}
      <div className={parts.row}>
        {next && (
          <a className={parts.mainButton} href={`#network/${next.id}`}>
            Next call
          </a>
        )}
        <a className={next ? parts.button : parts.mainButton} href="#network">
          All calls
        </a>
      </div>
    </section>
  );
}
