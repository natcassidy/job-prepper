import { inWords, perform } from '../world/perform';
import type { Action, Cause, Fix, Ticket, World } from './contract';
import { amounts, fact, matches, teach } from './learn';
import {
  broken,
  causeOf,
  type Entry,
  failing,
  heard,
  passes,
  type Run,
  same,
  settled,
  spent,
  stepOf,
  type Time,
  time,
  worked,
  worlds,
} from './run';

/** One line of the end-of-run review: something the learner did, and what it was worth. */
export interface Line {
  entry: number; // its place in the log
  did: string;
  command?: string;
  outcome?: string; // for the check that failed at the start: whether it worked this time
  learned: string[]; // facts that were new at the time
  decided: boolean; // gave a note that proved the cause
  minutes?: number; // off the class clock, while it was running
  aside?: string; // where it went the long way round, and why
}

export interface Review {
  lines: Line[];
  checks: number; // run before the cause was named
  enough: number; // the fewest that prove it, for someone who knew where to look
  hints: number;
  wrong: number; // causes named that weren't it
  shown: boolean; // asked to be shown the rest
  time: Time | null; // how the class clock ended up
}

/** What the learner did, which of it decided the matter, and where it went the long way round. */
export function review(ticket: Ticket, run: Run): Review {
  const deciding = sources(ticket, run);
  const states = worlds(ticket, run);
  const named = run.log.findIndex(({ reply }) => reply.is === 'named');
  const looks = run.log
    .slice(0, named < 0 ? undefined : named)
    .filter(
      (entry) =>
        entry.reply.is === 'shown' &&
        !isHelp(entry) &&
        entry.shown.every(worked) &&
        !entry.shown.every(saidNothing),
    );
  return {
    lines: run.log.flatMap((entry, i) => {
      const line = describe(ticket, run, entry, i, states);
      const minutes = run.began === undefined || i <= run.began ? spent(entry) : 0;
      return line
        ? [{ ...line, entry: i, decided: deciding.has(i), ...(ticket.clock && { minutes }) }]
        : [];
    }),
    checks: looks.length,
    enough: fewest(ticket, causeOf(ticket, run.cause)),
    hints: run.log.filter(({ reply }) => reply.is === 'hinted').length,
    wrong: run.log.filter(({ reply }) => reply.is === 'wrong').length,
    shown: !!run.showing,
    time: time(ticket, run),
  };
}

/** The fewest checks that prove a cause, with what the caller says. */
export function fewest(ticket: Ticket, cause: Cause): number {
  const world = broken(ticket, cause);
  const told = heard(ticket, cause.id).flatMap(({ facts }) => facts);
  const checks = ticket.steps
    .flatMap((step) => step.checks)
    .map((check) => teach(ticket, perform(world, check.action).observed, []));
  const enough = (facts: string[]) => {
    const all = amounts(ticket, [...told, ...facts]);
    return cause.provenBy.some((set) => set.every((id) => all.includes(id)));
  };
  const some = (facts: string[], from: number, more: number): boolean =>
    more === 0
      ? enough(facts)
      : checks.some((each, i) => i >= from && some([...facts, ...each], i + 1, more - 1));
  for (let count = 1; count < checks.length; count++) if (some([], 0, count)) return count;
  return checks.length;
}

/** The log entries behind the notes that proved the cause, through anything worked out from them. */
function sources(ticket: Ticket, run: Run): Set<number> {
  const found = new Set<number>();
  const trace = (id: string) => {
    const note = run.notes.find((each) => each.fact === id);
    if (note) found.add(note.entry);
    for (const each of fact(ticket, id).from ?? []) trace(each);
  };
  for (const id of settled(ticket, run).proof) trace(id);
  return found;
}

type Said = Pick<Line, 'did' | 'learned'> & Partial<Pick<Line, 'command' | 'aside' | 'outcome'>>;

function describe(
  ticket: Ticket,
  run: Run,
  entry: Entry,
  at: number,
  states: World[], // after each entry
): Said | null {
  const { event, reply } = entry;
  // What was read out of a result belongs to the result.
  const learned = run.notes.flatMap((note) => (note.entry === at ? [note.fact] : []));
  switch (event.do) {
    case 'ask':
      return {
        did: `Asked “${ticket.questions.find(({ id }) => id === event.question)?.text}”`,
        learned,
      };
    case 'act': {
      if (isHelp(entry)) return null;
      const aside =
        wasted(run, entry, at) ?? misread(run, at) ?? fellShort(ticket, run, at, states);
      const after = run.log.slice(0, at).some((each) => each.reply.is === 'named');
      const goal = after && ticket.goal.find((each) => same(each.action, event.action));
      const seen = entry.shown.flatMap(({ observed }) => observed);
      const worked = goal && seen.some((one) => matches(goal.expect, one));
      return {
        ...named(ticket, run, event.action, after),
        learned,
        ...(goal && { outcome: worked ? 'It worked.' : 'It still failed.' }),
        ...(aside && { aside }),
      };
    }
    case 'mark': {
      if (event.as === null) return null;
      const label = stepOf(ticket, event.step)?.label;
      const said = { did: `Marked “${label}” as ${event.as}`, learned };
      if (reply.is === 'no-evidence') {
        return {
          ...said,
          aside: reply.result
            ? 'It did fail, but only because another step was broken.'
            : reply.against
              ? 'Your notes said otherwise.'
              : 'Nothing in your notes showed that yet.',
        };
      }
      const truth = event.step === causeOf(ticket, run.cause).breaks ? 'broken' : 'working';
      if (event.as !== truth) {
        const result = event.as === 'broken' && failing(ticket, run, event.step);
        return {
          ...said,
          aside: result
            ? 'It did fail, but only because another step was broken.'
            : `That step was ${truth}.`,
        };
      }
      if (reply.is === 'marked' && !reply.backed) {
        return { ...said, aside: 'You were right, but nothing in your notes showed it yet.' };
      }
      return said;
    }
    case 'name': {
      const label = [...ticket.causes, ...ticket.decoys].find(
        ({ id }) => id === event.cause,
      )?.label;
      const said = { did: `Named the cause: ${label}`, learned };
      if (reply.is === 'wrong') {
        const guess = reply.facts.length === 0 && 'That was a guess: your notes didn’t say yet. ';
        return {
          did: `Named a wrong cause: ${label}`,
          learned,
          aside: `${guess || ''}${reply.says}`,
        };
      }
      if (reply.is === 'thin') {
        return { ...said, aside: `That was the cause. Still open at the time: ${reply.doubt}` };
      }
      return reply.is === 'named' ? said : null;
    }
    case 'fix': {
      const fix = ticket.fixes.find(({ id }) => id === event.fix);
      if (reply.is !== 'fixed') return null;
      const aside = fix && shortOf(ticket, run, fix, at, states);
      return { did: `Changed: ${fix?.label}`, learned, ...(aside && { aside }) };
    }
    case 'undo':
      return { did: 'Undid a change', learned };
    case 'hint': {
      // Three presses on one move are one hint. The last says the most.
      const after = run.log[at + 1]?.reply;
      const more = reply.is === 'hinted' && after?.is === 'hinted' && after.level > reply.level;
      return reply.is === 'hinted' && !more
        ? { did: `Used a hint, level ${reply.level} of 3`, learned, aside: reply.says }
        : null;
    }
    case 'point':
      return { did: 'Asked where in the result it says so', learned };
    case 'show':
      return { did: 'Asked to be shown the rest', learned };
    default:
      return null;
  }
}

/** Why one of the ticket's fixes wasn't the answer, if it wasn't, or not by itself. */
function shortOf(
  ticket: Ticket,
  run: Run,
  fix: Fix,
  at: number,
  states: World[],
): string | undefined {
  const { notYet = [], solvedBy } = causeOf(ticket, run.cause);
  // The last piece of a solution needs no excuse, even if it did nothing by itself the first time.
  const part = solvedBy.some((solution) => solution.includes(fix.id));
  const now = states[at];
  if (part && now && passes(ticket, now)) return undefined;
  if (fix.harm && now && same(now, states[at - 1])) return 'There was nothing there to change.';
  return fix.harm ?? notYet.find(({ after }) => after === fix.id)?.says;
}

/** The same for one that was typed. Half of one only counts if they stopped there to test it. */
function fellShort(ticket: Ticket, run: Run, at: number, states: World[]): string | undefined {
  const reply = run.log[at]?.reply;
  if (reply?.is !== 'fixed') return undefined;
  const find = (id: string | undefined) => ticket.fixes.find((each) => each.id === id);
  const whole = find(reply.as);
  if (whole) return shortOf(ticket, run, whole, at, states);
  return run.log[at + 1]?.reply.is === 'fixed' ? undefined : find(reply.half)?.half;
}

function named(
  ticket: Ticket,
  run: Run,
  action: Action,
  after: boolean, // once the cause is named, opening the site is proof and not a check
): Pick<Line, 'did' | 'command'> {
  const checks = ticket.steps.flatMap((step) => step.checks);
  const known = (after ? [...ticket.goal, ...checks] : [...checks, ...ticket.goal]).find((each) =>
    same(each.action, action),
  );
  if (action.do !== 'run') {
    const { where, does } = inWords(run.world, action);
    return { did: known?.label ?? (does ? `${where}: ${does}` : 'Looked at something') };
  }
  const on = run.world.machines?.[action.on]?.label;
  return { did: known?.label ?? `Typed on ${on}`, command: action.command };
}

/** Why a check told the learner nothing, if it didn't. After the cause is named, none is wasted. */
function wasted(run: Run, entry: Entry, at: number): string | undefined {
  if (entry.reply.is === 'held') return 'That would have changed something, so it was held.';
  if (entry.reply.is !== 'shown' || run.notes.some((note) => note.entry === at)) return undefined;
  if (entry.reply.asks) {
    const [first] = entry.shown;
    const again = run.log.findIndex(
      ({ shown }, i) => i !== at && shown.some((one) => same(one.action, first?.action)),
    );
    if (again >= 0 && again < at) return 'You’d already seen this one.';
    return again > at ? undefined : 'You never said what it told you.';
  }
  if (run.log.slice(0, at).some(({ reply }) => reply.is === 'named')) {
    // A change that didn't take looks the same as one that did, so say what was missing.
    const [one] = entry.shown;
    return one?.show.as === 'terminal' && !one.show.text ? one.note : undefined;
  }
  if (entry.shown.some((one) => !one.known)) return 'This console doesn’t have that command.';
  const repeat = entry.shown.every((one) =>
    run.log.slice(0, at).some((each) => each.shown.some((old) => same(old.action, one.action))),
  );
  if (repeat) return 'You’d already seen this one.';
  return entry.shown.some((one) => one.facts.length > 0)
    ? 'Your notes already said what this shows.'
    : 'Nothing in this went into your notes.';
}

/** The first thing a result was taken to mean, when that was wrong. */
function misread(run: Run, at: number): string | undefined {
  const reply = run.log.find(
    ({ event, reply: { is } }) => event.do === 'read' && event.entry === at && is === 'misread',
  )?.reply;
  return reply?.is === 'misread' ? `You first read it as “${reply.says[0]}”.` : undefined;
}

/** A line that printed nothing, such as a path the console doesn't have, isn't a check either. */
function saidNothing({ show, observed }: Entry['shown'][number]): boolean {
  return show.as === 'terminal' && !show.text && observed.length === 0;
}

/** Asking the console what it can do isn't a check. */
function isHelp({ event }: Entry): boolean {
  return (
    event.do === 'act' &&
    event.action.do === 'run' &&
    /^\s*(help|get-help|man|get-command|gcm|hostname)\b/i.test(event.action.command)
  );
}
