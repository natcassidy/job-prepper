import { useState } from 'react';
import { another, calls, enoughToMix, isCall, lookAround } from '../../network/calls';
import type { DeviceId } from '../../network/net';
import {
  act,
  begin,
  type Do,
  draw,
  drawn,
  elsewhere,
  first,
  leftOver,
  nextAfter,
  type Play,
} from '../../network/play';
import { keepCall } from '../../progress/store';
import { Icon } from '../parts/Icon';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { Standing } from '../parts/Standing';
import { TermText } from '../parts/TermText';
import { useMedia } from '../parts/useMedia';
import { store, useProgress } from '../progress';
import { Device } from './Device';
import styles from './Network.module.css';
import { Plan } from './Plan';
import { Trail } from './Trail';

export function Network({ id }: { id?: string | undefined }) {
  return id && isCall(id) ? <Playing key={id} call={id} /> : <List />;
}

function List() {
  const { network = {} } = useProgress().saved;
  const found = calls.filter(({ id }) => id in network).length;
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
          open the site again on a computer where it didn’t. Play one again and the fault is
          somewhere else.
        </p>
        <div className={parts.offer}>
          <div>
            <h3>Another call</h3>
            <p className={parts.quiet}>
              {found < enoughToMix
                ? `One of the faults you’ve found, in another place, and nobody says which. It opens once you’ve found ${enoughToMix}.`
                : 'One of the faults you’ve found, in another place. Nobody says which. There’s always another.'}
            </p>
          </div>
          {found >= enoughToMix && (
            <a className={parts.button} href={`#network/${another}`}>
              Take a call
            </a>
          )}
        </div>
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

/** Which fault each open call has, so that loading the page again doesn't change it for another. */
const memory = {
  key: 'job-prepper-calls',
  all(): Record<string, [kind: string, title: string]> {
    try {
      return JSON.parse(window.sessionStorage.getItem(this.key) ?? '{}') ?? {};
    } catch {
      return {};
    }
  },
  keep({ call, kind, fault, closed }: Play) {
    const { [call]: _, ...others } = this.all();
    const all = kind && fault && !closed ? { ...others, [call]: [kind, fault.title] } : others;
    try {
      window.sessionStorage.setItem(this.key, JSON.stringify(all));
    } catch {
      // Without it, a call that's loaded again only starts in another place.
    }
  },
};

/** What somebody finds when they open a call: where they were, or the fault in a new place. */
function opened(call: string): Play {
  const { network = {} } = store.get().saved;
  const was = open.get(call);
  if (was && !was.closed) return was;
  const [kind = '', title = ''] = (!was && memory.all()[call]) || [];
  const again = drawn(kind, title);
  if (again) return begin(call, again);
  if (call === another) return begin(call, draw(network, was?.fault));
  return begin(
    call,
    call in network ? elsewhere(call, was?.fault ?? first(call)?.fault, network) : first(call),
  );
}

function Playing({ call }: { call: string }) {
  const [play, setPlay] = useState(() => {
    const now = opened(call);
    memory.keep(now);
    return now;
  });
  const wide = useMedia('(min-width: 1000px)');
  const [device, setDevice] = useState<DeviceId | null>(null);
  const [tabs, setTabs] = useState<Partial<Record<DeviceId, string>>>({});

  function put(next: Play) {
    open.set(call, next);
    memory.keep(next);
    setPlay(next);
  }

  function send(action: Do) {
    const next = act(play, action);
    put(next);
    if (next.closed && !play.closed) {
      const typed = Object.values(next.typed).flatMap((lines) => lines.map((each) => each.command));
      if (next.kind) {
        const at = new Date().toISOString();
        store.update(keepCall(next.kind, at, next.hints > 0, typed, next.fault?.title));
      }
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

  const { fault, kind } = play;
  const fresh = (next: Play) => {
    put(next);
    setDevice(null);
    setTabs({});
    setTimeout(() => {
      window.scrollTo(0, 0);
      document.querySelector('h1')?.focus();
    });
  };
  const again = () => fresh(begin(call, fault && kind ? { fault, kind } : undefined));
  const more = () => fresh(opened(call));
  if (call === another && !fault) return <List />;
  return (
    <Page
      title={fault?.title ?? 'Look around'}
      beside={
        <a className={styles.back} href="#network">
          All calls
        </a>
      }
    >
      {fault && (
        <figure className={styles.caller}>
          <blockquote>“{fault.says}”</blockquote>
          <figcaption>{fault.who}</figcaption>
        </figure>
      )}
      {play.closed && <Closed play={play} more={more} />}
      <div className={styles.bench}>
        <div className={styles.map}>
          <Plan play={play} chosen={device} open={show} />
        </div>
        <div>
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
                says={!wide && <Says play={play} send={send} />}
              />
            ) : (
              <p className={styles.empty}>
                Choose a device on the plan to open it.
                {fault && ' The computer the caller is on is a good place to start.'}
              </p>
            )}
            <Aside play={play} send={send} again={again} />
          </div>
          {(wide || !device) && <Says play={play} send={send} />}
        </div>
      </div>
    </Page>
  );
}

function Aside(props: { play: Play; send: (action: Do) => void; again: () => void }) {
  const { play, send, again } = props;
  const { fault } = play;
  return (
    <aside className={styles.aside} aria-label="Help and changes">
      <Method />
      {fault && !play.closed && (
        <section>
          <div role="status">
            <ol className={styles.hints}>
              {fault.hints.slice(0, play.hints).map((hint) => (
                <li key={hint}>
                  <TermText not="Port">{hint}</TermText>
                </li>
              ))}
            </ol>
          </div>
          {play.hints < 3 && (
            <button type="button" className={parts.button} onClick={() => send({ do: 'hint' })}>
              {['Get a hint', 'Get a second hint', 'Tell me what’s wrong'][play.hints]}
            </button>
          )}
          {play.hints === 0 && (
            <p className={parts.quiet}>There are three, and the last one gives it away.</p>
          )}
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
  { ask: 'Is it connected?', how: 'The light at the back, or ipconfig.' },
  {
    ask: 'Has it got a proper address, and a gateway?',
    how: 'ipconfig /all. An address that starts with 169.254 isn’t. Compare with a computer that works: only the address should be different, and in another room the gateway too.',
  },
  {
    ask: 'Do its neighbour and its gateway answer?',
    how: 'ping, one after the other. PCs answer here. Elsewhere, Windows’ own firewall often stops that.',
  },
  {
    ask: 'How far does it get after that?',
    how: 'tracert. Then the route table where the replies stop, and the one after it. “Net unreachable” comes from a router that has no route. “Host unreachable” means that whoever sent it looked for the address on its own network, and nobody answered.',
  },
  {
    ask: 'Does the name turn into the right address?',
    how: 'nslookup. Compare the answer with ipconfig on the server itself.',
  },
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

/** What came of the last change, or why the call isn't over. It follows along at the bottom. */
function Says({ play: { says, still }, send }: { play: Play; send: (action: Do) => void }) {
  return (
    <div id="says" tabIndex={-1} role="status" className={styles.says} data-ok={says?.ok ?? false}>
      {(says || still) && (
        <>
          <p>
            {says ? (
              <>
                <b>{says.ok ? 'Done.' : 'Not changed.'}</b> {says.text}
                {!/[.?!]$/.test(says.text) && '.'}
                {says.ok && ' Now test again.'}
              </>
            ) : (
              <>
                <b>Not over yet.</b> {still}
              </>
            )}
          </p>
          <button type="button" className={parts.quietButton} onClick={() => send({ do: 'heard' })}>
            Close<span className={parts.hidden}> this message</span>
          </button>
        </>
      )}
    </div>
  );
}

function Closed({ play, more }: { play: Play; more: () => void }) {
  const { network = {} } = useProgress().saved;
  const { fault, call } = play;
  if (!fault) return null;
  const next = call === another ? undefined : nextAfter(call, (id) => id in network);
  const left = leftOver(play.net);
  return (
    <section aria-labelledby="closed" className={styles.closed}>
      <h2 id="closed" tabIndex={-1}>
        <Icon name="working" /> The site opens again, for everyone
      </h2>
      <p>
        <TermText not="Port">{fault.was}</TermText>
      </p>
      <h3>A short way to it</h3>
      <Trail fault={fault} />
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
        <button type="button" className={next ? parts.button : parts.mainButton} onClick={more}>
          {call === another ? 'Another call' : 'The same fault, somewhere else'}
        </button>
        <a className={parts.button} href="#network">
          All calls
        </a>
      </div>
      <p className={parts.quiet}>
        What was wrong is in your <a href="#notebook">Notebook</a> now, under Network. The commands
        you ran are under Commands.
      </p>
    </section>
  );
}
