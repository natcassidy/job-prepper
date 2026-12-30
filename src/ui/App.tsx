import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { using } from '../net/flow';
import { begin, cutOff, leftOver, pick, type Topic, topics } from '../net/lab';
import { type DeviceId, desks, names } from '../net/net';
import styles from './app.module.css';
import { load, reduce, save, start } from './save';
import { Diagram } from './scene/Diagram';
import { type Box, near, type View, views } from './scene/layout';
import { nameOf, stepsOf } from './scene/packet';
import { type Hand, Scene } from './scene/Scene';
import type { Windows } from './screens/Desktop';
import { Screens } from './screens/Screens';

const places: { id: View; name: string }[] = [
  { id: 'building', name: 'Building' },
  { id: 'room', name: 'Room 12' },
  { id: 'staff', name: 'Staff room' },
  { id: 'rack', name: 'Rack' },
];

const list = new Intl.ListFormat('en-CA');
const main = `${styles.button} ${styles.main}`;

/** Windows without an address asks for one again by itself. A real one waits minutes, and we don't. */
const AGAIN = 15_000;

export function App() {
  const [lab, act] = useReducer(reduce, undefined, start);
  const [been, setBeen] = useState(() => load().been);
  const [look, setLook] = useState<Box>(views.building);
  const [place, setPlace] = useState<View | null>('building');
  const [plan, setPlan] = useState(false);
  const [open, setOpen] = useState<DeviceId[]>([]);
  const [at, setAt] = useState<DeviceId | null>(null);
  const [windows, setWindows] = useState<Partial<Record<DeviceId, Windows>>>({});
  const [hand, setHand] = useState<Hand | null>(null);
  const [say, setSay] = useState('');
  const [quiet, setQuiet] = useState(false); // the result has been put away
  const [replay, setReplay] = useState<{ i: number; going: boolean } | null>(null);
  const { net, fault, fixed, shown, sent } = lab;

  useEffect(() => save(been, lab), [been, lab]);

  const waiting = desks.some((desk) => using(net, desk)?.itself);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => act({ do: 'ask again' }), AGAIN);
    return () => clearInterval(timer);
  }, [waiting]);

  // Whatever they watched is about the network as it was.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new command ends the last replay
  useEffect(() => setReplay(null), [sent]);

  // They read the answer, put it away, and then mended it.
  useEffect(() => {
    if (fixed) setQuiet(false);
  }, [fixed]);

  const show = (device: DeviceId) => {
    setOpen((now) => (now.includes(device) ? now : [...now, device]));
    setAt(device);
    setLook(near(device));
    setPlace(null);
    setPlan(false);
  };
  const close = (device: DeviceId) => {
    const left = open.filter((each) => each !== device);
    setOpen(left);
    if (at === device) setAt(left.at(-1) ?? null);
    if (left.length === 0) go('building');
  };
  const watch = () => {
    go('building'); // a packet can go anywhere, so they see all of it
    setReplay({ i: 0, going: true });
  };
  const go = (view: View) => {
    setPlan(false);
    setPlace(view);
    setLook({ ...views[view] }); // a new one each time, so it goes back after they've moved around
  };
  const restart = (topic?: Topic | 'nothing' | 'again') => {
    const next = topic === 'nothing' ? undefined : topic === 'again' ? fault : pick(topic, been);
    if (next && topic !== 'again') setBeen([...been, next.id]);
    act({ do: 'begin', lab: begin(next) });
    setOpen([]);
    setAt(null);
    setWindows({});
    setHand(null);
    setQuiet(false);
    go('building');
  };

  const steps = useMemo(() => stepsOf(sent.all), [sent]);
  const step = replay ? steps[replay.i] : undefined;
  const arrive = useCallback(() => {
    // A moment to read what changed before it goes on.
    setTimeout(
      () =>
        setReplay((now) =>
          now?.going
            ? now.i + 1 < steps.length
              ? { ...now, i: now.i + 1 }
              : { ...now, going: false }
            : now,
        ),
      900,
    );
  }, [steps.length]);

  const out = useMemo(() => cutOff(net), [net]); // what anybody could see from the doorway
  const cut = (fault && !fixed) || out.length > 0; // by a fault, or by whatever they pulled
  const result = fault && (fixed || shown) && !quiet;
  const holding = hand && net.cables[hand.cable];
  const different = useMemo(() => leftOver(net), [net]);
  const answer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (quiet) answer.current?.focus(); // the card had it, and that's gone
  }, [quiet]);

  return (
    <div className={styles.app} data-split={at ? '' : undefined}>
      <header className={styles.top}>
        <h1>Job Prepper</h1>
        <nav aria-label="Where to look">
          {places.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={styles.place}
              aria-pressed={!plan && place === id}
              onClick={() => go(id)}
            >
              {name}
            </button>
          ))}
          <button
            type="button"
            className={styles.place}
            aria-pressed={plan}
            onClick={() => setPlan(!plan)}
          >
            Diagram
          </button>
        </nav>
        <p className={styles.state} role="status" data-is={cut ? 'broken' : undefined}>
          {fault && !fixed
            ? 'One thing is broken'
            : cut
              ? 'Something is cut off'
              : fixed
                ? different.length > 0
                  ? 'Works, but not as it was'
                  : 'Fixed'
                : 'Everything works'}
        </p>
        {fault && !result && (
          <button
            ref={answer}
            type="button"
            className={styles.button}
            onClick={() => {
              setQuiet(false);
              act({ do: 'show' });
            }}
          >
            {fixed ? 'What was wrong' : 'Show the answer'}
          </button>
        )}
        <button
          type="button"
          className={styles.button}
          onClick={() => restart(fault && !fixed ? 'again' : 'nothing')}
        >
          {fault && !fixed ? 'Start over' : 'Reset'}
        </button>
        <Break onPick={restart} mend={!!fault && !fixed} />
      </header>

      <main className={styles.stage}>
        <div className={styles.picture}>
          <Scene
            net={net}
            look={look}
            hand={hand}
            step={step}
            onHand={setHand}
            onChange={act}
            onOpen={show}
            onSay={setSay}
            onArrive={arrive}
            onMoved={() => setPlace(null)}
            onLost={() => go('building')}
          />
          {plan && <Diagram />}
          {result && fault && (
            <section className={styles.result} aria-label="What was wrong">
              <h2>
                {!fixed
                  ? 'What’s wrong'
                  : different.length > 0
                    ? 'It works again, but not the way it was.'
                    : 'Fixed. Every screen has the site again.'}
              </h2>
              <p>{fault.was}</p>
              <h3>Where it shows</h3>
              <ul>
                {fault.seen.map(({ on, type, says }) => (
                  <li key={says}>
                    {on && type && (
                      <code>
                        {names[on]}: {type}
                      </code>
                    )}
                    {says}
                  </li>
                ))}
              </ul>
              <h3>The usual fix</h3>
              <p>{fault.fix}</p>
              {fixed && different.length > 0 && (
                <>
                  <h3>What’s different now</h3>
                  <ul>
                    {different.map((each) => (
                      <li key={each}>{each}</li>
                    ))}
                  </ul>
                </>
              )}
              <div className={styles.buttons}>
                {fixed && (
                  <button type="button" className={main} onClick={() => restart()}>
                    Break something else
                  </button>
                )}
                <button type="button" className={styles.button} onClick={() => setQuiet(true)}>
                  Close
                </button>
              </div>
            </section>
          )}
        </div>

        {!plan && (
          <section className={styles.replay} aria-label="Watch the last packets">
            {step && replay ? (
              <>
                <div className={styles.words} aria-live="polite">
                  <h2>
                    {step.reply && <span>Answer</span>}
                    {step.title}
                  </h2>
                  <p>{step.says}</p>
                </div>
                <dl>
                  {step.head.map(({ name, value }) => {
                    const was = steps[replay.i - 1]?.head.find((each) => each.name === name)?.value;
                    return (
                      <div
                        key={name}
                        data-new={was !== undefined && was !== value ? '' : undefined}
                      >
                        <dt>{name}</dt>
                        <dd>
                          {value.split(' → ').map((part, i) => (
                            <span key={part}>{i > 0 ? `→ ${part}` : part}</span>
                          ))}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <div className={styles.controls}>
                  <button
                    type="button"
                    className={styles.button}
                    disabled={replay.i === 0}
                    onClick={() => setReplay({ i: replay.i - 1, going: false })}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    className={styles.button}
                    disabled={replay.i === steps.length - 1}
                    onClick={() => setReplay({ i: replay.i + 1, going: false })}
                  >
                    Next
                  </button>
                  <span>
                    {replay.i + 1} of {steps.length}
                  </span>
                  <button type="button" className={styles.button} onClick={() => setReplay(null)}>
                    Stop watching
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className={styles.button}
                disabled={steps.length === 0}
                onClick={watch}
              >
                {steps.length === 0
                  ? 'No packets to watch yet'
                  : `▶ Watch the packets: ${sent.from}, ${nameOf(sent.all)}`}
              </button>
            )}
          </section>
        )}
        <footer className={styles.say} data-holding={holding ? '' : undefined}>
          <p>
            {holding
              ? `Cable ${holding.label} is in your hand. ${say || 'Click a free socket to plug it in, or anywhere else to let go.'}`
              : plan
                ? 'The same network, drawn the way a network diagram is.'
                : say ||
                  'Point at anything to see what it is. Click a computer or a box to use it, or a plug to pull it.'}
          </p>
          {out.length > 0 && (
            <p className={styles.trouble}>
              The learning site doesn’t open on {list.format(out.map((desk) => names[desk]))}.
            </p>
          )}
        </footer>
      </main>

      {at && (
        <aside className={styles.screen} aria-label="Screens">
          <Screens
            lab={lab}
            open={open}
            at={at}
            windows={windows}
            onWindows={(device, next) => setWindows({ ...windows, [device]: next })}
            onPick={show}
            onClose={close}
            onDo={act}
          />
        </aside>
      )}
    </div>
  );
}

/** Breaks one thing. They can choose what kind, which is how to practise one part. */
function Break({
  onPick,
  mend,
}: {
  onPick: (topic?: Topic | 'nothing') => void;
  mend: boolean; // something is broken now, so there's a way back
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !box.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', away);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', away);
    };
  }, [open]);
  const choose = (topic?: Topic | 'nothing') => {
    setOpen(false);
    onPick(topic);
  };
  return (
    <div className={styles.break} ref={box}>
      <button type="button" className={main} aria-expanded={open} onClick={() => setOpen(!open)}>
        Break something
      </button>
      {open && (
        <ul>
          <li>
            <button type="button" className={styles.choice} data-any="" onClick={() => choose()}>
              Anything
            </button>
          </li>
          {topics.map(({ id, name }) => (
            <li key={id}>
              <button type="button" className={styles.choice} onClick={() => choose(id)}>
                {name}
              </button>
            </li>
          ))}
          {mend && (
            <li>
              <button type="button" className={styles.choice} onClick={() => choose('nothing')}>
                Nothing: make it all work
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
