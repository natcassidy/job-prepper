import { perform } from '../world/perform';
import type { Action, Cause, Check, Ticket, World } from './contract';
import { amounts, matches, teach } from './learn';
import { findable, options, rightly } from './read';
import { broken, heard, known, mostProof, passes, play, type Run, same, start } from './run';

/**
 * The walkthrough check. It plays every cause of a ticket and reports what a learner would run
 * into, by the rule it breaks. The rules are listed in docs/architecture.md.
 */
export type Rule =
  | 'shape' // ids point at things that exist, and commands are ones the console knows
  | 'healthy' // 1. the healthy world passes every goal, and the cause breaks one
  | 'answers' // 2. every question has an answer, and none of them names the broken step
  | 'teaches' // 3. checks on the path teach something, and highlights are in the output
  | 'reads' // 13. everything a check teaches has a wrong reading beside it, so there's something to read
  | 'marks' // 4. every mark on the path has evidence
  | 'proof' // 5. the path proves the cause
  | 'calls' // 6. no check calls the broken step working, or blames a healthy one
  | 'ruled-out' // 7. every other cause has a reason, resting on something the learner can see
  | 'solution' // 8. each solution works, and no part of it is enough alone
  | 'other-fix' // 9. no other safe fix solves it
  | 'after' // 11. once it's solved, no check calls anything broken
  | 'undo' // undoing puts everything back, and nothing changes a world it was only given
  | 'class' // 10. the class can always be got going, in time, without fixing or spoiling anything
  | 'close'; // the whole run can be played to the end, and reloaded at any point

export interface Problem {
  rule: Rule;
  says: string;
}

/** Every problem with a ticket, or none. */
export function walk(ticket: Ticket): Problem[] {
  return [...walkShape(ticket), ...ticket.causes.flatMap((cause) => walkCause(ticket, cause))];
}

export function walkCause(ticket: Ticket, cause: Cause): Problem[] {
  const problems: Problem[] = [];
  const report = (rule: Rule, says: string) => problems.push({ rule, says });
  const attempt = (rule: Rule, what: string, work: () => void) => {
    try {
      work();
    } catch (error) {
      report(rule, `${what}: ${error instanceof Error ? error.message : error}`);
    }
  };

  attempt('shape', 'the cause can’t be set up', () => {
    const healthy = freeze(structuredClone(ticket.healthy));
    const world = freeze(broken(ticket, cause));
    if (!passes(ticket, healthy)) report('healthy', 'the healthy world fails a goal');
    if (passes(ticket, world)) report('healthy', 'the cause breaks no goal');
    attempt('answers', 'answers', () => answers(ticket, cause, report));
    attempt('calls', 'checks', () => checks(ticket, cause, world, report));
    attempt('ruled-out', 'other causes', () => ruledOut(ticket, cause, report));
    attempt('solution', 'fixes', () => fixes(ticket, cause, world, report));
    attempt('class', 'the class', () => gettingGoing(ticket, cause, world, report));
    attempt('close', 'playing it', () => playThrough(ticket, cause, report));
  });
  return problems;
}

type Report = (rule: Rule, says: string) => void;

export function walkShape(ticket: Ticket): Problem[] {
  const problems: Problem[] = [];
  const checksById = ticket.steps.flatMap((step) => step.checks);
  const groups: Record<string, { id: string }[]> = {
    step: ticket.steps,
    question: ticket.questions,
    fact: ticket.facts,
    fix: ticket.fixes,
    check: checksById,
    cause: [...ticket.causes, ...ticket.decoys],
  };
  for (const [kind, items] of Object.entries(groups)) {
    const ids = items.map(({ id }) => id);
    for (const id of ids.filter((each, i) => ids.indexOf(each) !== i)) {
      problems.push({ rule: 'shape', says: `two of its ${kind}s are called ${id}` });
    }
  }
  const exists = (kind: string, id: string, where: string) => {
    if (!groups[kind]?.some((item) => item.id === id)) {
      problems.push({ rule: 'shape', says: `${where} names a ${kind} that doesn’t exist: ${id}` });
    }
  };
  for (const { id, from = [], shows, fails } of ticket.facts) {
    if (fails) exists('step', fails, id);
    for (const each of from) exists('fact', each, id);
    if (shows) exists('step', shows.step, id);
  }
  for (const cause of ticket.causes) {
    exists('step', cause.breaks, cause.id);
    for (const move of cause.path) {
      if ('check' in move) exists('check', move.check, cause.id);
      else exists('step', move.mark, cause.id);
    }
    const facts = [
      ...cause.provenBy.flat(),
      ...Object.values(cause.answers).flatMap((answer) => answer.facts ?? []),
      ...Object.values(cause.notThese).flatMap((reason) => reason.facts),
    ];
    for (const id of facts) exists('fact', id, cause.id);
    for (const id of cause.solvedBy.flat()) exists('fix', id, cause.id);
    for (const { after, undo } of cause.notYet ?? []) {
      exists('fix', after, cause.id);
      if (undo && cause.solvedBy.flat().includes(after)) {
        problems.push({ rule: 'shape', says: `${cause.id} is solved by ${after}, and undoes it` });
      }
    }
  }
  for (const { id, next } of ticket.fixes) if (next) exists('fix', next, id);
  for (const way of ticket.clock?.ways ?? []) exists('check', way, 'the clock');
  const rounds = new Set(ticket.causes.map((cause) => cause.round));
  if (rounds.size < 3) {
    problems.push({ rule: 'shape', says: 'a round has no cause of its own' });
  }
  return problems;
}

function answers(ticket: Ticket, cause: Cause, report: Report) {
  for (const { id } of ticket.questions) {
    if (!cause.answers[id]?.says) report('answers', `${cause.id} has no answer to ${id}`);
  }
  // A caller who names the broken step leaves nothing to find.
  for (const id of heard(ticket, cause.id).flatMap((answer) => answer.facts)) {
    if (ticket.facts.find((each) => each.id === id)?.shows?.state === 'broken') {
      report('answers', `the caller in ${cause.id} says which step is broken: ${id}`);
    }
  }
}

/** Every check in the ticket, not only the ones on the path: the learner can run any of them. */
function checks(ticket: Ticket, cause: Cause, world: World, report: Report) {
  for (const check of ticket.steps.flatMap((step) => step.checks)) {
    const { observed, known, changed, show } = perform(world, check.action);
    if (!known) report('shape', `the console doesn’t know the command in ${check.id}`);
    if (changed) report('shape', `${check.id} changes something, so it isn’t a check`);

    const facts = teach(ticket, observed, []).map((id) => ticket.facts.find((f) => f.id === id));
    if (onPath(cause).has(check.id) && facts.length === 0) {
      report('teaches', `${check.id} is on the path of ${cause.id} and teaches nothing`);
    }
    for (const fact of facts) {
      const parts = [fact?.highlight ?? []].flat();
      if (parts.length > 0 && !parts.some((part) => JSON.stringify(show).includes(part))) {
        report('teaches', `${check.id} doesn’t show “${parts.join('” or “')}”`);
      }
    }
    const told = heard(ticket, cause.id).flatMap((answer) => answer.facts);
    const seen = teach(ticket, observed, []).filter((id) => !told.includes(id));
    const direct = seen.some((id) => ticket.facts.find((each) => each.id === id)?.when);
    if (direct && options(ticket, cause, check.action, seen).length === 0) {
      report('reads', `${check.id} has only one way to read it in ${cause.id}`);
    }
  }
  const learnable = findable(ticket, cause);
  for (const { id, shows, fails } of ticket.facts.filter((fact) => learnable.has(fact.id))) {
    if (fails === cause.breaks) {
      report(
        'calls',
        `in ${cause.id}, ${id} says that ${fails} only fails because of another step`,
      );
    }
    if (!shows) continue;
    const truth = shows.step === cause.breaks ? 'broken' : 'working';
    if (shows.state !== truth) {
      report('calls', `in ${cause.id}, ${id} calls ${shows.step} ${shows.state}`);
    }
  }
}

/** What every check in the ticket shows. */
function everyCheck(ticket: Ticket, world: World) {
  return ticket.steps
    .flatMap((step) => step.checks)
    .flatMap((check: Check) => perform(world, check.action).observed);
}

function ruledOut(ticket: Ticket, cause: Cause, report: Report) {
  const learnable = findable(ticket, cause);
  const given = amounts(
    ticket,
    heard(ticket, cause.id).flatMap(({ facts }) => facts),
  );
  for (const { id } of [...ticket.causes, ...ticket.decoys]) {
    if (id === cause.id) continue;
    const reason = cause.notThese[id];
    if (!reason?.says) report('ruled-out', `${cause.id} doesn’t say why it isn’t ${id}`);
    else if (reason.facts.length === 0) report('ruled-out', `${id} is ruled out by no evidence`);
    for (const fact of reason?.facts ?? []) {
      if (!learnable.has(fact)) {
        report('ruled-out', `in ${cause.id}, ${id} is ruled out by ${fact}, which can’t be seen`);
      }
    }
  }
  for (const id of new Set(cause.provenBy.flat())) {
    if (!cause.doubts[id]) report('proof', `${cause.id} doesn’t say what ${id} settles`);
  }
  for (const set of cause.provenBy) {
    if (set.length > mostProof) report('proof', `${cause.id} needs more notes than can be picked`);
    if (set.every((id) => given.includes(id))) {
      report('proof', `what the caller says is enough to prove ${cause.id}`);
    }
    for (const fact of set) {
      if (!learnable.has(fact)) report('proof', `${fact} can’t be found out in ${cause.id}`);
    }
  }
}

/** Tries every combination of fixes, so nothing else can quietly work. */
function fixes(ticket: Ticket, cause: Cause, world: World, report: Report) {
  const apply = (ids: string[]) =>
    ticket.fixes
      .filter((fix) => ids.includes(fix.id))
      .flatMap((fix) => fix.actions)
      .reduce((w, action) => {
        const { world: after, known, changed } = perform(w, action);
        if (!known) report('shape', `the console doesn’t know “${words(action)}”`);
        return changed ? freeze(after) : w;
      }, world);

  for (const solution of cause.solvedBy) {
    const after = apply(solution);
    if (!passes(ticket, after)) {
      report('solution', `${solution.join(' and ')} doesn’t solve ${cause.id}`);
    }
    const now = teach(
      ticket,
      everyCheck(ticket, after).filter(({ past }) => !past),
      [],
    );
    for (const { id, shows } of ticket.facts.filter((fact) => now.includes(fact.id))) {
      if (shows?.state === 'broken') {
        report('after', `with ${cause.id} solved, ${id} still calls ${shows.step} broken`);
      }
    }
    if (solution.some((id) => ticket.fixes.find((fix) => fix.id === id)?.harm)) {
      report('solution', `a solution to ${cause.id} does harm`);
    }
    for (const part of combinations(solution)) {
      if (part.length < solution.length && passes(ticket, apply(part))) {
        report('solution', `${part.join(' and ') || 'nothing'} is enough to solve ${cause.id}`);
      }
    }
  }
  const safe = ticket.fixes.filter((fix) => !fix.harm).map((fix) => fix.id);
  for (const ids of combinations(safe)) {
    const listed = cause.solvedBy.some((solution) => solution.every((id) => ids.includes(id)));
    if (!listed && passes(ticket, apply(ids))) {
      report('other-fix', `${ids.join(' and ')} also solves ${cause.id}`);
    }
  }
}

/** Classroom tickets: something harmless always gets the class going, and the example fits the time. */
function gettingGoing(ticket: Ticket, cause: Cause, world: World, report: Report) {
  const { clock } = ticket;
  if (!clock) return;
  const starts = (action: Action) =>
    perform(world, action).observed.some((seen) =>
      clock.running.some((each) => matches(each, seen)),
    );
  const checks = ticket.steps.flatMap((step) => step.checks);
  const ways = checks.filter(({ id }) => clock.ways.includes(id));
  if (!ways.some((way) => starts(way.action))) {
    report('class', `nothing offered gets the class going in ${cause.id}`);
  }
  for (const check of checks) {
    if (!ways.includes(check) && starts(check.action)) {
      report('class', `${check.id} starts the class in ${cause.id}, but isn’t offered as a way`);
    }
  }
  const cost = (actions: Action[]) =>
    actions.reduce((sum, action) => sum + perform(world, action).minutes, 0);
  const needed =
    cost(checks.filter(({ id }) => onPath(cause).has(id)).map(({ action }) => action)) +
    cost(
      ticket.fixes.filter(({ id }) => cause.solvedBy[0]?.includes(id)).flatMap((f) => f.actions),
    );
  if (needed + cost(ways.map((way) => way.action)) > clock.minutes) {
    report('class', `the worked example of ${cause.id} doesn’t fit in ${clock.minutes} minutes`);
  }
}

function onPath(cause: Cause): Set<string> {
  return new Set(cause.path.flatMap((move) => ('check' in move ? [move.check] : [])));
}

/** Plays the worked example from the first check to the write-up, by the learner's own rules. */
function playThrough(ticket: Ticket, cause: Cause, report: Report) {
  let run = start(ticket, cause.id, cause.round === 'solo' ? 'hints' : cause.round);
  const go = (event: Parameters<typeof play>[2]) => {
    freeze(run);
    const after = play(ticket, run, event);
    const reloaded = play(ticket, JSON.parse(JSON.stringify(run)) as Run, event);
    if (!same(after, reloaded)) report('close', `a reload before “${event.do}” changes the run`);
    run = after;
    return run.log.at(-1)?.reply.is;
  };

  for (const move of cause.path) {
    if ('check' in move) {
      const check = ticket.steps.flatMap((s) => s.checks).find(({ id }) => id === move.check);
      if (check) go({ do: 'act', action: check.action });
      const reading = rightly(ticket, run);
      if (reading) go(reading);
    } else if (go({ do: 'mark', step: move.mark, as: move.as }) !== 'marked') {
      report('marks', `${cause.id} marks ${move.mark} as ${move.as} with nothing to show for it`);
    }
  }

  const proof = cause.provenBy.find((set) => set.every((id) => known(run).includes(id)));
  if (!proof) {
    report('proof', `the path of ${cause.id} never proves it`);
    return;
  }
  if (go({ do: 'name', cause: cause.id, proof }) !== 'named') {
    report('proof', `${cause.id} can’t be named with the notes from its own path`);
    return;
  }
  const before = run.world;
  for (const fix of cause.solvedBy[0] ?? []) go({ do: 'fix', fix });
  while (run.fixes[0]) go({ do: 'undo', entry: run.fixes[0].entry });
  if (!same(run.world, before)) report('undo', `undoing the fixes for ${cause.id} leaves a trace`);

  for (const fix of cause.solvedBy[0] ?? []) go({ do: 'fix', fix });
  if (go({ do: 'close' }) !== 'not-proven') {
    report('close', `${cause.id} can be closed before the fix is checked`);
  }
  for (const goal of ticket.goal) go({ do: 'act', action: goal.action });
  if (go({ do: 'close' }) !== 'closed') report('close', `${cause.id} can’t be closed`);
}

function combinations(ids: string[]): string[][] {
  const sets: string[][] = [[]];
  for (const id of ids) sets.push(...sets.map((set) => [...set, id]));
  return sets;
}

function words(action: Action): string {
  return action.do === 'run' ? action.command : JSON.stringify(action);
}

/** Makes any later change to a world or a run an error, so sharing data by accident shows up. */
function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const each of Object.values(value)) freeze(each);
  }
  return value;
}
