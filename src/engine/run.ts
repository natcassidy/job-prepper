import { commandFor, given } from '../world/console';
import { perform } from '../world/perform';
import type {
  Action,
  Cause,
  Check,
  Fix,
  Observation,
  Round,
  Show,
  StepState,
  Ticket,
  World,
} from './contract';
import { amounts, fact, matches, teach, workOut } from './learn';
import { hint } from './moves';
import { readings } from './read';
import { same } from './same';

export { same } from './same';

/**
 * One play-through of a ticket: a plain object, saved as JSON after every event, and a reducer that
 * turns an event into the next one. Nothing here changes the run or the world it was given.
 */
export interface Run {
  ticket: string;
  cause: string;
  round: Round;
  again?: true; // every round has been done, so the caller's first words fit any of the causes
  reads?: true; // the learner says what each result means. Runs from before D69 were told
  stage: Stage;
  step: string; // the open step in the chain, or '' before one is chosen
  world: World;
  log: Entry[]; // everything the learner did, in order, and what came back
  notes: Note[];
  marks: Record<string, StepState>;
  named: { proof: string[] } | null; // set once the cause is named and proven
  fixes: Applied[]; // changes that are in place now, oldest first
  changedAt: number; // the log's length when the world last changed
  hint: { about: string; level: Level } | null;
  closed: boolean;
  writeUp: WriteUp; // saved as it's typed
  compared: boolean; // true once the model answer has been shown beside it
  showing?: true; // the learner asked to be shown the rest
  on?: string; // the computer the console is on, by its key in the world
  began?: number; // the log entry that let the class start. Classroom tickets only.
  elsewhere?: number; // story minutes spent on other calls while this one waited, in a mixed shift
}

export type Stage = 'ask' | 'check' | 'fix' | 'write';
export type Level = 1 | 2 | 3;

/** One thing in the learner's notes, and the log entry it came from, or `fromCaller`. */
export interface Note {
  fact: string;
  entry: number;
}

/** The entry of a note that the caller gave, before the log began. */
export const fromCaller = -1;

export interface Applied {
  entry: number; // its place in the log, which names it for undo
  fix?: string; // missing when it was typed and isn't one of the ticket's own
  actions: Action[];
  before: World;
}

export interface WriteUp {
  cause: string;
  fix: string;
  prevent: string;
  ticked: number[]; // which points of the model answer the learner says they covered
}

export type Event =
  | { do: 'go'; stage: Stage }
  | { do: 'open'; step: string }
  | { do: 'move'; to: string } // the console, to another computer
  | { do: 'ask'; question: string } // only in runs from before the call was given up front (D66)
  | { do: 'act'; action: Action; typed?: true }
  | { do: 'read'; entry: number; picked: string[] } // what the learner says a result tells them
  | { do: 'point'; entry: number } // show me where it says so
  | { do: 'mark'; step: string; as: StepState | null }
  | { do: 'name'; cause: string; proof: string[] }
  | { do: 'fix'; fix: string }
  | { do: 'undo'; entry: number }
  | { do: 'hint' }
  | { do: 'show' }
  | { do: 'close' }
  | { do: 'write'; writeUp: WriteUp }
  | { do: 'compare' };

/** What came back. The interface turns these into words. */
export type Reply =
  | { is: 'answered'; says: string; fresh: string[] }
  | { is: 'shown'; fresh: string[]; asks?: true } // `asks` when there's something in it to read
  | { is: 'read'; fresh: string[]; more?: true } // right, and `more` when that isn't all of it
  | { is: 'misread'; says: string[] } // the readings that were wrong
  | { is: 'pointed' }
  | { is: 'held' } // typed something that changes things before naming the cause
  | { is: 'marked'; backed: boolean }
  // a note that disagrees, or one that shows it failing because of another step
  | { is: 'no-evidence'; against?: string; result?: string }
  | { is: 'no-proof' }
  | { is: 'thin'; doubt: string; try?: string } // what's still in doubt, and a check to try
  | { is: 'wrong'; says: string; facts: string[]; try?: string } // the notes that rule it out, or a check that would
  | { is: 'named' }
  | { is: 'locked' }
  // the ticket's own fix it turned out to be, or the one it's part of the way through
  | { is: 'fixed'; fresh: string[]; as?: string; half?: string }
  | { is: 'undone'; forGood?: true; lost?: string } // a later fix that was made from this one, and went with it
  | { is: 'hinted'; level: Level; says: string }
  | { is: 'showing' }
  | { is: 'not-proven' }
  | { is: 'harm'; entry: number } // a change that has to go first, by its place in the log
  | { is: 'half'; fix: string } // it works, and the rest of this fix is still to do
  | { is: 'closed' }
  | { is: 'compared' };

export interface Entry {
  event: Event;
  reply: Reply;
  shown: Shown[]; // what appeared. Empty for anything that isn't an action
}

export interface Shown {
  action: Action;
  show: Show;
  observed: Observation[];
  facts: string[]; // everything it proves, new or not
  known: boolean; // false when the console didn't have the command
  note?: string; // one line from us
  minutes?: number; // story minutes it took
}

/** More than this and picking evidence would stop being a choice. */
export const mostProof = 3;

export function start(ticket: Ticket, cause: string, round: Round, again = false): Run {
  const given = heard(ticket, cause).flatMap(({ facts }) => facts);
  const notes = [...new Set([...given, ...workOut(ticket, given, [])])];
  return {
    ticket: ticket.id,
    cause,
    round,
    ...(again && { again }),
    reads: true,
    stage: 'ask',
    // Where to look first is the learner's to choose. On your own, the console is there from the start.
    step: (round === 'solo' && ticket.steps[0]?.id) || '',
    world: broken(ticket, causeOf(ticket, cause)),
    log: [],
    notes: notes.map((id) => ({ fact: id, entry: fromCaller })),
    marks: {},
    named: null,
    fixes: [],
    changedAt: 0,
    hint: null,
    closed: false,
    writeUp: { cause: '', fix: '', prevent: '', ticked: [] },
    compared: false,
  };
}

/** The healthy world with one cause's fault in it. */
export function broken(ticket: Ticket, cause: Cause): World {
  const world = structuredClone(ticket.healthy);
  cause.change(world);
  return world;
}

/** The next run. An event that makes no sense here returns the same object. */
export function play(ticket: Ticket, run: Run, event: Event): Run {
  const after = turn(ticket, run, event);
  if (!ticket.clock || after.began !== undefined || after.log.length === run.log.length) {
    return after;
  }
  const seen = after.log.at(-1)?.shown.flatMap((one) => one.observed) ?? [];
  const begins = ticket.clock.running.some((each) => seen.some((one) => matches(each, one)));
  return begins ? { ...after, began: after.log.length - 1 } : after;
}

function turn(ticket: Ticket, run: Run, event: Event): Run {
  if (run.closed) {
    if (event.do === 'write') return { ...run, writeUp: event.writeUp };
    if (event.do !== 'compare' || run.compared) return run;
    return add({ ...run, compared: true }, event, { is: 'compared' });
  }

  switch (event.do) {
    case 'go':
      return event.stage === 'write' ? run : { ...run, stage: event.stage };
    case 'open':
      return stepOf(ticket, event.step) ? { ...run, step: event.step } : run;
    case 'move':
      return run.world.machines?.[event.to] ? { ...run, on: event.to } : run;
    case 'ask':
      return ask(ticket, run, event);
    case 'act':
      return act(ticket, run, event);
    case 'read':
      return read(ticket, run, event);
    case 'point':
      return readings(ticket, run, event.entry).length > 0
        ? add(run, event, { is: 'pointed' })
        : run;
    case 'mark':
      return mark(ticket, run, event);
    case 'name':
      return name(ticket, run, event);
    case 'fix':
      return fix(ticket, run, event);
    case 'undo':
      return undo(ticket, run, event);
    case 'hint': {
      const next = hint(ticket, run);
      return add({ ...run, hint: next }, event, {
        is: 'hinted',
        level: next.level,
        says: next.says,
      });
    }
    case 'show':
      return run.showing ? run : showing(ticket, run, event);
    case 'close':
      return close(ticket, run, event);
    default:
      return run;
  }
}

/** False when the ticket has changed so much that a saved run no longer makes sense. */
export function fits(ticket: Ticket, run: Run): boolean {
  const cause = ticket.causes.find(({ id }) => id === run.cause);
  const has = (items: { id: string }[], id: string) => items.some((item) => item.id === id);
  return (
    !!cause &&
    holds(ticket, run.world) &&
    (run.step === '' || has(ticket.steps, run.step)) &&
    Object.keys(run.marks).every((step) => has(ticket.steps, step)) &&
    run.notes.every((note) => has(ticket.facts, note.fact)) &&
    heard(ticket, run.cause).every(({ facts }) => facts.every((id) => known(run).includes(id))) &&
    run.fixes.every(({ fix }) => !fix || has(ticket.fixes, fix))
  );
}

/** True when a world has everything the ticket's checks and goals look at. */
function holds(ticket: Ticket, world: World): boolean {
  try {
    for (const { action } of [...ticket.steps.flatMap((step) => step.checks), ...ticket.goal]) {
      perform(world, action);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * A run that was left before its ticket was rewritten, played again on the ticket as it is now. Null
 * when that can't be done, because it used something that's gone.
 */
export function catchUp(ticket: Ticket, old: Run): Run | null {
  try {
    const { reads: _, ...told } = start(ticket, old.cause, old.round, old.again);
    let run: Run = old.reads ? { ...told, reads: true } : told;
    for (const { event } of old.log) {
      const after = play(ticket, run, event);
      if (after.log.length !== run.log.length + 1) return null; // an undo names its place in the log
      run = after;
    }
    const { stage, step, writeUp, compared, hint } = old;
    run = {
      ...run,
      ...{ stage, step, writeUp, compared, hint },
      ...(old.on && { on: old.on }),
      ...(old.elsewhere && { elsewhere: old.elsewhere }), // no event of this call's says so
    };
    return run.closed === old.closed && fits(ticket, run) ? run : null;
  } catch {
    return null;
  }
}

type Of<Kind extends Event['do']> = Extract<Event, { do: Kind }>;

/** Every answer is in the notes already. An old log still needs its entry, or the ones after it move. */
function ask(ticket: Ticket, run: Run, event: Of<'ask'>): Run {
  const answer = causeOf(ticket, run.cause).answers[event.question];
  return answer ? add(run, event, { is: 'answered', says: answer.says, fresh: [] }) : run;
}

function act(ticket: Ticket, run: Run, event: Of<'act'>): Run {
  const done = perform(run.world, event.action);
  if (done.changed && !run.named) return add(run, event, { is: 'held' });

  const shown = [show(ticket, run, event.action, done)];
  const fresh = unknown(run, shown[0]?.facts ?? []);
  if (!done.changed) {
    // Before the cause is named, what it means is the learner's to say.
    const asks = add(run, event, { is: 'shown', fresh: [], asks: true }, shown);
    if (readings(ticket, asks, run.log.length).length > 0) return asks;
    return note(add(run, event, { is: 'shown', fresh }, shown), fresh);
  }

  const change = { entry: run.log.length, actions: [event.action], before: run.world };
  // Typing the opposite of an earlier change undoes it, the same as the Undo button.
  const undone = run.fixes.findLastIndex((_, at) => same(without(run.fixes, at).world, done.world));
  const fixes =
    undone < 0
      ? recognise(ticket, [...run.fixes, change], done.world)
      : without(run.fixes, undone).fixes;
  const as = undone < 0 ? fixes.at(-1)?.fix : undefined;
  const changed = { ...run, world: done.world, fixes };
  const half = as ? undefined : begun(ticket, changed, true)?.id;
  const reply: Reply = { is: 'fixed', fresh, ...(as && { as }), ...(half && { half }) };
  const next = add(changed, event, reply, shown);
  return note({ ...next, changedAt: next.log.length }, fresh);
}

/** Only a reading with nothing wrong in it counts, or picking everything would be the way to do it. */
function read(ticket: Ticket, run: Run, { entry, picked }: Of<'read'>): Run {
  const all = readings(ticket, run, entry);
  const chosen = all.filter(({ id }) => picked.includes(id));
  if (chosen.length === 0) return run;
  const event: Event = { do: 'read', entry, picked: chosen.map(({ id }) => id) };
  const wrong = chosen.filter(({ right }) => !right).map(({ says }) => says);
  if (wrong.length > 0) return add(run, event, { is: 'misread', says: wrong });

  const seen = chosen.map(({ id }) => id);
  const fresh = unknown(run, [...seen, ...workOut(ticket, seen, known(run))]);
  const more = all.some(({ id, right }) => right && !seen.includes(id));
  return note(add(run, event, { is: 'read', fresh, ...(more && { more }) }), fresh, entry);
}

/** From here on the app says what everything means, starting with what hasn't been read yet. */
function showing(ticket: Ticket, run: Run, event: Of<'show'>): Run {
  let now = run;
  for (const at of run.log.keys()) {
    const seen = readings(ticket, now, at).flatMap(({ id, right }) => (right ? [id] : []));
    now = note(now, unknown(now, [...seen, ...workOut(ticket, seen, known(now))]), at);
  }
  return add({ ...now, showing: true }, event, { is: 'showing' });
}

function mark(ticket: Ticket, run: Run, event: Of<'mark'>): Run {
  const step = stepOf(ticket, event.step);
  if (!step) return run;
  if (event.as === null) {
    const { [event.step]: _, ...marks } = run.marks;
    return add({ ...run, marks }, event, { is: 'marked', backed: true });
  }
  const says = known(run)
    .map((id) => fact(ticket, id))
    .filter((each) => each.shows?.step === step.id);
  const backed = says.some((each) => each.shows?.state === event.as);
  if (!backed && (run.round !== 'solo' || run.showing)) {
    const result = event.as === 'broken' && failing(ticket, run, step.id);
    if (result) return add(run, event, { is: 'no-evidence', result });
    const against = says[0]?.id;
    return add(run, event, { is: 'no-evidence', ...(against && { against }) });
  }
  const marks = { ...run.marks, [step.id]: event.as };
  return add({ ...run, marks }, event, { is: 'marked', backed });
}

/** A note that shows a step failing, though another one is what's broken. */
export function failing(ticket: Ticket, run: Run, step: string): string | undefined {
  return known(run).find((id) => fact(ticket, id).fails === step);
}

/** A check that shows one particular fact. */
function source(ticket: Ticket, run: Run, id: string): string | undefined {
  const start = broken(ticket, causeOf(ticket, run.cause));
  return ticket.steps
    .flatMap((step) => step.checks)
    .find((check) => teach(ticket, perform(start, check.action).observed, []).includes(id))?.id;
}

function name(ticket: Ticket, run: Run, event: Of<'name'>): Run {
  if (run.named) return run;
  const cause = causeOf(ticket, run.cause);
  const proof = [...new Set(event.proof)].filter((id) => known(run).includes(id));
  if (proof.length === 0 || proof.length > mostProof) return add(run, event, { is: 'no-proof' });

  if (event.cause !== cause.id) {
    const reason = cause.notThese[event.cause];
    if (!reason) return run;
    const facts = reason.facts.filter((id) => known(run).includes(id));
    // A guess mustn't earn what a check would have. Say where to look, not what's there.
    const settles = facts.length === 0 ? source(ticket, run, reason.facts[0] ?? '') : undefined;
    return add(run, event, {
      ...{ is: 'wrong', says: reason.says, facts },
      ...(settles && { try: settles }),
    });
  }
  const [missing] = stillNeeds(ticket, run, proof);
  if (missing) {
    const settles = known(run).includes(missing) ? undefined : source(ticket, run, missing);
    return add(run, event, {
      is: 'thin',
      doubt: cause.doubts[missing] ?? '',
      ...(settles && { try: settles }),
    });
  }
  const marks = settleMarks(ticket, run, cause.breaks);
  return { ...add({ ...run, marks, named: { proof } }, event, { is: 'named' }), stage: 'fix' };
}

/** Once the cause is proven, only its own step is broken. Any other that was marked so goes by the notes. */
function settleMarks(ticket: Ticket, run: Run, breaks: string): Run['marks'] {
  const works = (step: string) =>
    known(run).some((id) => {
      const { shows } = fact(ticket, id);
      return shows?.step === step && shows.state === 'working';
    });
  const others = Object.entries(run.marks)
    .filter(([step, as]) => step !== breaks && (as === 'working' || works(step)))
    .map(([step]) => [step, 'working'] as const);
  return { ...Object.fromEntries(others), [breaks]: 'broken' };
}

/** The notes picked when the cause was named: the ones that proved it, and the ones that only fit. */
export function settled(ticket: Ticket, run: Run): { proof: string[]; leads: string[] } {
  const picked = run.named?.proof ?? [];
  const shown = amounts(ticket, picked);
  const sets = causeOf(ticket, run.cause).provenBy.filter((set) =>
    set.every((id) => shown.includes(id)),
  );
  const parts = (id: string): string[] => [id, ...(fact(ticket, id).from ?? []).flatMap(parts)];
  const needed = sets.flat().flatMap(parts);
  const counts = (id: string) => parts(id).some((each) => needed.includes(each));
  return { proof: picked.filter(counts), leads: picked.filter((id) => !counts(id)) };
}

/**
 * What these notes still need before they prove the cause. There can be several ways to prove it, so
 * this follows the one the learner has started on, and then one their notes can finish.
 */
export function stillNeeds(ticket: Ticket, run: Run, proof: string[]): string[] {
  const shown = amounts(ticket, proof);
  const has = known(run);
  const ways = causeOf(ticket, run.cause).provenBy.map((set) => {
    const missing = set.filter((id) => !shown.includes(id));
    const begun = set.length - missing.length;
    return { missing, begun, unknown: missing.filter((id) => !has.includes(id)).length };
  });
  ways.sort(
    (a, b) =>
      Math.min(a.missing.length, 1) - Math.min(b.missing.length, 1) ||
      b.begun - a.begun ||
      a.unknown - b.unknown ||
      a.missing.length - b.missing.length,
  );
  return ways[0]?.missing ?? [];
}

function fix(ticket: Ticket, run: Run, event: Of<'fix'>): Run {
  const chosen = ticket.fixes.find((each) => each.id === event.fix);
  if (!chosen) return run;
  // One that did nothing can be tried again, once whatever was in its way is gone. So can one that
  // a later change replaced.
  const placed = run.fixes.some(
    (each) => each.fix === chosen.id && !idle(run, each) && !replaced(run, each),
  );
  if (placed && !chosen.again) return run;
  if (!run.named) return add(run, event, { is: 'locked' });

  let world = run.world;
  let learned: string[] = [];
  const shown = chosen.actions.map((action) => {
    const done = perform(world, action);
    world = done.world;
    const one = show(ticket, run, action, done);
    learned = [...learned, ...one.facts];
    return one;
  });
  const fresh = unknown(run, learned);
  const next = add({ ...run, world }, event, { is: 'fixed', fresh }, shown);
  const change = {
    entry: run.log.length,
    fix: chosen.id,
    actions: chosen.actions,
    before: run.world,
  };
  return note({ ...next, changedAt: next.log.length, fixes: [...run.fixes, change] }, fresh);
}

function undo(ticket: Ticket, run: Run, event: Of<'undo'>): Run {
  const at = run.fixes.findIndex((each) => each.entry === event.entry);
  if (at < 0) return run;
  const { world, fixes } = without(run.fixes, at);
  const { forGood } = ticket.fixes.find(({ id }) => id === run.fixes[at]?.fix) ?? {};
  // A later change can have been made from this one, such as a copy of a copy.
  const after = { ...run, world, fixes };
  const lost = run.fixes
    .slice(at + 1)
    .find((each, i) => !idle(run, each) && idle(after, fixes[at + i] as Applied))?.fix;
  const reply: Reply = { is: 'undone', ...(forGood && { forGood }), ...(lost && { lost }) };
  const next = add(after, event, reply);
  return { ...next, changedAt: next.log.length };
}

/** Goes back to the world before one change, then makes the later ones again. */
function without(fixes: Applied[], at: number): { world: World; fixes: Applied[] } {
  let world = (fixes[at] as Applied).before;
  const later = fixes.slice(at + 1).map((each) => {
    const before = world;
    for (const action of each.actions) world = perform(world, action).world;
    return { ...each, before };
  });
  return { world, fixes: [...fixes.slice(0, at), ...later] };
}

function close(ticket: Ticket, run: Run, event: Of<'close'>): Run {
  if (!run.named) return add(run, event, { is: 'locked' });
  const harmful = unwanted(ticket, run);
  if (harmful) return add(run, event, { is: 'harm', entry: harmful.entry });
  if (goals(ticket, run).some((state) => state !== 'passing')) {
    return add(run, event, { is: 'not-proven' });
  }
  const part = begun(ticket, run)?.id;
  if (part && causeOf(ticket, run.cause).solvedBy.some((solution) => solution.includes(part))) {
    return add(run, event, { is: 'half', fix: part });
  }
  return { ...add(run, event, { is: 'closed' }), closed: true, stage: 'write' };
}

/**
 * A typed change that does the same as one of the ticket's own fixes counts as that fix, even when
 * it took a few commands. That's how a harmful one is still caught.
 */
function recognise(ticket: Ticket, fixes: Applied[], world: World): Applied[] {
  let first = fixes.length;
  while (first > 0 && !fixes[first - 1]?.fix) first--;
  for (let at = first; at < fixes.length; at++) {
    const from = fixes[at];
    if (!from) break;
    const actions = fixes.slice(at).flatMap((each) => each.actions);
    const matches = ticket.fixes.filter((each) => {
      const after = each.actions.reduce((w, action) => perform(w, action).world, from.before);
      return same(after, world);
    });
    // Two fixes can end up the same, such as starting an app and starting its whole server.
    const match = matches.find((each) => same(each.actions, actions)) ?? matches[0];
    if (match) {
      return [...fixes.slice(0, at), { ...from, fix: match.id, actions }];
    }
  }
  return fixes;
}

/**
 * The fix that something typed is part of the way through, if it's one of the ticket's. Other fixes
 * can have followed it, so this looks at each stretch of typing. `latest` asks about the last one.
 */
export function begun(ticket: Ticket, run: Run, latest = false): Fix | undefined {
  const { fixes } = run;
  for (let end = fixes.length; end > 0; ) {
    let first = end;
    while (first > 0 && !fixes[first - 1]?.fix) first--;
    const from = fixes[first]?.before;
    const to = fixes[end]?.before ?? run.world;
    if (first < end && from && !same(from, to)) {
      const match = ticket.fixes.find(({ id, actions, half }) => {
        if (!half || fixes.some((each) => each.fix === id)) return false;
        let world = from;
        return actions.slice(0, -1).some((action) => {
          world = perform(world, action).world;
          return same(world, to);
        });
      });
      if (match) return match;
    }
    if (latest) return undefined;
    end = first - 1;
  }
  return undefined;
}

function show(ticket: Ticket, run: Run, action: Action, done: ReturnType<typeof perform>): Shown {
  return {
    action,
    show: done.show,
    observed: done.observed,
    facts: teach(ticket, done.observed, current(run)),
    known: done.known,
    ...(done.note && { note: done.note }),
    ...(done.minutes && { minutes: done.minutes }),
  };
}

function add(run: Run, event: Event, reply: Reply, shown: Shown[] = []): Run {
  return { ...run, log: [...run.log, { event, reply, shown }] };
}

/** Puts facts in the notes, tied to the log entry they came from: the last one, unless it says. */
function note(run: Run, facts: string[], entry = run.log.length - 1): Run {
  return { ...run, notes: [...run.notes, ...facts.map((id) => ({ fact: id, entry }))] };
}

// Reading a run

export function known(run: Run): string[] {
  return run.notes.map((each) => each.fact);
}

/**
 * What's known about things as they are now. Two checks only add up to something when nothing was
 * changed between them, so what was seen before the last change is left out. What the caller said
 * is not.
 */
function current(run: Run): string[] {
  const told = run.notes.filter(({ entry }) => entry === fromCaller);
  const seen = run.log.slice(run.changedAt).flatMap((entry) => entry.shown);
  const read = seen.flatMap(({ facts }) => facts).filter((id) => known(run).includes(id));
  return [...told.map(({ fact: id }) => id), ...read];
}

function unknown(run: Run, facts: string[]): string[] {
  return [...new Set(facts)].filter((id) => !known(run).includes(id));
}

/** What the caller has said about it, without the answers that had nothing in them. */
export function heard(ticket: Ticket, cause: string) {
  const { answers } = causeOf(ticket, cause);
  return ticket.questions.flatMap(({ id, text }) => {
    const { says = '', facts = [] } = answers[id] ?? {};
    return facts.length > 0 ? [{ id, text, says, facts }] : [];
  });
}

/** The caller's first words. */
export function opening(ticket: Ticket, run: Run): string {
  return run.again ? ticket.again : causeOf(ticket, run.cause).says;
}

export function causeOf(ticket: Ticket, id: string): Cause {
  const found = ticket.causes.find((cause) => cause.id === id);
  if (!found) throw new Error(`${ticket.id} has no such cause`);
  return found;
}

export function checkOf(ticket: Ticket, id: string): Check {
  const found = ticket.steps.flatMap((step) => step.checks).find((check) => check.id === id);
  if (!found) throw new Error(`${ticket.id} has no check called ${id}`);
  return found;
}

export function stepOf(ticket: Ticket, id: string) {
  return ticket.steps.find((step) => step.id === id);
}

/** True once a check's lesson is known, whether by its button or by an equivalent command. */
export function checked(ticket: Ticket, run: Run, check: Check): boolean {
  if (ran(run, check.action)) return true;
  const start = broken(ticket, causeOf(ticket, run.cause));
  const facts = teach(ticket, perform(start, check.action).observed, []);
  return facts.length > 0 && facts.every((id) => known(run).includes(id));
}

export function ran(run: Run, action: Action): boolean {
  return run.log.some((entry) => entry.shown.some((one) => same(one.action, action)));
}

export type GoalState = 'not run' | 'failing' | 'passing';

/** How each goal stands, going only by what the learner ran since the world last changed. */
export function goals(ticket: Ticket, run: Run): GoalState[] {
  const since = run.log.slice(run.changedAt).flatMap((entry) => entry.shown);
  return ticket.goal.map(({ action, expect }) => {
    if (since.some((one) => one.observed.some((seen) => matches(expect, seen)))) return 'passing';
    return since.some((one) => same(one.action, action)) ? 'failing' : 'not run';
  });
}

/**
 * A change that's in place and has to go before the ticket can close, and why: one that does harm
 * whatever the cause, or one that did harm this time and helped nobody.
 */
export function unwanted(ticket: Ticket, run: Run) {
  const { notYet = [] } = causeOf(ticket, run.cause);
  for (const change of run.fixes) {
    if (idle(run, change) || replaced(run, change)) continue;
    const fix = meant(ticket, change);
    const says =
      (change.fix && fix?.harm) ||
      tooWide(ticket, change) ||
      notYet.find((each) => each.undo && each.after === fix?.id)?.says;
    if (says) return { entry: change.entry, says, ...(change.fix && { fix: change.fix }) };
  }
  return undefined;
}

/** Why something typed can't stay when it does a fix's work with its limit left out. */
function tooWide(ticket: Ticket, { fix, actions }: Applied): string | undefined {
  if (fix) return undefined;
  return ticket.fixes.find(
    (each) =>
      each.needs &&
      actions.some((typed) => {
        const limit = typed.do === 'run' && given(typed.command, each.needs?.option ?? '');
        return likeness(each, typed) && (!limit || limit.toLowerCase() === 'any');
      }),
  )?.needs?.says;
}

const likeness = (fix: Fix, typed: Action) =>
  typed.do === 'run' &&
  fix.actions.some(
    (action) =>
      action.do === 'run' &&
      action.on === typed.on &&
      commandFor(action.command)?.name === commandFor(typed.command)?.name,
  );

/**
 * What the last thing typed was on the way to being, when it isn't one of the ticket's fixes yet:
 * some of its commands, or the right command with something else in it.
 */
export function nearly(ticket: Ticket, run: Run): { fix: Fix; done: number } | undefined {
  const change = run.fixes.at(-1);
  if (!change || change.fix || idle(run, change)) return undefined;
  const useful = causeOf(ticket, run.cause).solvedBy.flat();
  const fixes = ticket.fixes.filter(({ id }) => useful.includes(id));
  for (const fix of fixes) {
    let world = change.before;
    for (const [i, action] of fix.actions.slice(0, -1).entries()) {
      world = perform(world, action).world;
      if (same(world, run.world) && !same(world, change.before)) return { fix, done: i + 1 };
    }
  }
  const alike = fixes.find((fix) => change.actions.some((typed) => likeness(fix, typed)));
  return alike && { fix: alike, done: 0 };
}

/** The ticket's own fix that a change is, or that something typed does the first part of. */
function meant(ticket: Ticket, { fix, actions, before }: Applied): Fix | undefined {
  if (fix) return ticket.fixes.find(({ id }) => id === fix);
  const [typed] = actions;
  const after = typed && perform(before, typed).world;
  if (!after || same(after, before)) return undefined;
  return ticket.fixes.find(({ actions: [first] }) => {
    return !!first && same(perform(before, first).world, after);
  });
}

/** True once every goal passes, with nothing in place that only hides the fault. */
export function proven(ticket: Ticket, run: Run): boolean {
  const passing = goals(ticket, run).every((state) => state === 'passing');
  return !!run.named && passing && !unwanted(ticket, run);
}

/** True when a world passes every goal, whether or not anyone has looked. */
export function passes(ticket: Ticket, world: World): boolean {
  return ticket.goal.every(({ action, expect }) =>
    perform(world, action).observed.some((seen) => matches(expect, seen)),
  );
}

/** The world after each entry in the log. */
export function worlds(ticket: Ticket, run: Run): World[] {
  let now = start(ticket, run.cause, run.round, run.again);
  return run.log.map(({ event }) => {
    now = play(ticket, now, event);
    return now.world;
  });
}

/** What the chain shows for a step. Everything is live once the fix is proven. */
export function stepState(ticket: Ticket, run: Run, step: string): StepState | 'unknown' {
  if (!run.closed && !proven(ticket, run)) return run.marks[step] ?? 'unknown';
  // A fix can break something else. If that's been seen since, the chain says so.
  const seen = run.log.slice(run.changedAt).flatMap((entry) => entry.shown);
  const broke = seen
    .flatMap(({ facts }) => facts)
    .some((id) => {
      const { shows } = fact(ticket, id);
      return shows?.step === step && shows.state === 'broken';
    });
  return broke ? 'broken' : 'working';
}

/** True when a change that's in place left everything as it was, such as a command that failed. */
export function idle(run: Run, change: Applied): boolean {
  const next = run.fixes[run.fixes.indexOf(change) + 1];
  return same(unlogged(change.before), unlogged(next?.before ?? run.world));
}

/** True when later changes set the same controls to something else, so nothing of this one is left. */
export function replaced(run: Run, change: Applied): boolean {
  const later = run.fixes.slice(run.fixes.indexOf(change) + 1).flatMap(({ actions }) => actions);
  return change.actions.every((one) => {
    if (one.do !== 'set') return false;
    const last = later.findLast(
      (each) => each.do === 'set' && each.thing === one.thing && each.control === one.control,
    );
    return last?.do === 'set' && last.to !== one.to;
  });
}

/** True when a goal passed before the last change, so it has to be looked at again. */
export function passedBefore(ticket: Ticket, run: Run): boolean {
  return ticket.goal.some(({ expect }) =>
    run.log
      .slice(0, run.changedAt)
      .some(
        ({ event, shown }) =>
          event.do === 'act' &&
          shown.some((one) => one.observed.some((seen) => matches(expect, seen))),
      ),
  );
}

/** A world without its log of services started. One that stopped again has only added a line there. */
function unlogged({ machines = {}, ...rest }: World) {
  const each = Object.entries(machines).map(([key, { starts: _, ...machine }]) => [key, machine]);
  return { ...rest, machines: Object.fromEntries(each) };
}

/** True when any help was used, which turns “Done alone” into “Done with help”. */
export function helped(run: Run): boolean {
  return run.log.some(({ reply }) => ['hinted', 'pointed', 'showing'].includes(reply.is));
}

export interface Time {
  left: number; // minutes until the class was due. Below zero, it's late by that much.
  began: boolean; // the class is running, so the clock has stopped
}

/** Where the story clock stands. It adds up what was done, so thinking and reading are free. */
export function time(ticket: Ticket, run: Run): Time | null {
  if (!ticket.clock) return null;
  const until = run.began === undefined ? run.log : run.log.slice(0, run.began + 1);
  const used = until.reduce((sum, entry) => sum + spent(entry), run.elsewhere ?? 0);
  return { left: ticket.clock.minutes - used, began: run.began !== undefined };
}

/** Story minutes one thing took. */
export function spent(entry: Entry): number {
  return entry.shown.reduce((sum, one) => sum + (one.minutes ?? 0), 0);
}

/** False for a command the console didn't have, or one typed wrong. An error can still be an answer. */
export function worked({ show, known, observed }: Shown): boolean {
  const failed = show.as === 'terminal' && show.text.includes('FullyQualifiedErrorId');
  return known && !(failed && observed.length === 0);
}

/** Every command that worked, once each, as it was typed. */
export function commandsUsed(run: Run): string[] {
  const used = run.log
    .flatMap((entry) => entry.shown)
    .flatMap((one) => (one.action.do === 'run' && worked(one) ? [one.action.command.trim()] : []));
  return [...new Set(used)];
}
