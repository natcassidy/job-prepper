import { expect, type Locator, type Page } from '@playwright/test';
import { runnerImport } from 'vite';

/** Finds a button by its exact name, and presses it the way the test wants to. */
export type Press = (name: string | RegExp, within?: Locator) => Promise<void>;

type How = 'mouse' | 'keyboard';

export function withMouse(page: Page): Press {
  return (name, within = page.locator('body')) =>
    within.getByRole('button', { name, exact: true }).first().click();
}

/** Tabs from wherever focus is until it reaches the control, as a keyboard user would. */
export function withKeyboard(page: Page): Press {
  return async (name, within = page.locator('body')) => {
    const button = within.getByRole('button', { name, exact: true }).first();
    await tabTo(page, () => button.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Enter');
  };
}

export async function tabTo(page: Page, reached: () => Promise<boolean>) {
  for (let i = 0; i < 120; i++) {
    if (await reached()) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab never reached it');
}

/** Starts with some rounds already finished, as the app itself saves them: ticket, then causes. */
export async function after(page: Page, finished: Record<string, string[]>, more: object = {}) {
  const runs = Object.entries(finished).flatMap(([ticket, causes]) =>
    causes.map((cause, i) => ({
      ticket,
      cause,
      round: ['guided', 'hints', 'solo'][i],
      at: `2026-03-0${i + 1}T09:00:00.000Z`,
      helped: false,
      wrong: 0,
    })),
  );
  runs.sort((a, b) => a.at.localeCompare(b.at));
  const saved = { version: 1, current: {}, runs, writeUps: [], settings: {}, ...more };
  await page.addInitScript((text) => {
    if (!localStorage.getItem('job-prepper')) localStorage.setItem('job-prepper', text);
  }, JSON.stringify(saved));
}

export async function writeUp(page: Page) {
  await page.getByLabel('What was wrong?').fill('One.');
  await page.getByLabel('What fixed it?').fill('Two.');
  await page.getByLabel('What would stop it happening again?').fill('Three.');
  await page.getByRole('button', { name: 'Save and compare' }).click();
}

type Action =
  { do: 'run'; on: string; command: string } | { do: 'look'; at: string } | { do: 'set' };
interface Ticket {
  id: string;
  steps: { checks: { label: string; action: Action }[] }[];
  fixes: { label: string; actions: Action[] }[];
}
interface Run {
  ticket: string;
  named?: string;
  log: { event: { do: string } }[];
  world: { machines?: Record<string, { label: string }> };
}

/** The app's own code, for what a learner would work out by reading. It isn't bundled for tests. */
const app = {
  read: load<{
    readings: (ticket: Ticket, run: Run, entry: number) => { says: string; right: boolean }[];
  }>('src/engine/read.ts'),
  tickets: load<{ tickets: Ticket[] }>('src/tickets/shared/all.ts'),
  names: load<{ nameOf: (run: Run, at: string) => string | undefined }>(
    'src/ui/ticket/placeNames.ts',
  ),
  room: load<{
    partOf: (action: Action) => string | undefined;
    controlsNow: (world: Run['world']) => { part: string; label: string; action: Action }[];
  }>('src/world/classroom.ts'),
};

function load<T>(path: string): () => Promise<T> {
  let coming: Promise<T> | undefined;
  return () => {
    coming ??= runnerImport<T>(new URL(`../${path}`, import.meta.url).pathname, {
      configFile: false,
      logLevel: 'error',
    }).then(({ module }) => module);
    return coming;
  };
}

const same = (a: Action, b: Action) => JSON.stringify(a) === JSON.stringify(b);

/** The run that's being played, as the app itself saved it. */
async function runOf(page: Page, id: string): Promise<Run> {
  const run = await page.evaluate((ticket) => {
    const { current = {}, shift } = JSON.parse(localStorage.getItem('job-prepper') ?? '{}');
    const calls: { run?: { ticket: string } }[] = shift?.calls ?? [];
    return calls.find((call) => call.run?.ticket === ticket)?.run ?? current[ticket];
  }, id);
  if (!run) throw new Error(`nothing saved for ${id}`);
  return run as Run;
}

/**
 * Presses buttons, and does a check by hand when it's given the name of one: picks the computer,
 * types the command or opens the window, and says what it shows. The fixes that are commands are
 * typed too.
 */
export function playing(page: Page, id: string, how: How = 'mouse'): Press {
  const press = how === 'mouse' ? withMouse(page) : withKeyboard(page);
  const fits = (name: string | RegExp, label: string) =>
    typeof name === 'string' ? name === label : name.test(label);

  return async (name) => {
    const { tickets } = await app.tickets();
    const ticket = tickets.find((each) => each.id === id);
    const started = await page.evaluate(() => localStorage.getItem('job-prepper') ?? '');
    if (!ticket || !started.includes(`"${id}"`)) return press(name);

    const checks = ticket.steps.flatMap((step) => step.checks);
    const check = checks.find(({ label }) => fits(name, label));
    const card = ticket.fixes.find(({ label }) => fits(name, label));
    if (card && !check) {
      return press(name, page.getByRole('region', { name: 'What you could change' }));
    }
    const fix = ticket.fixes.find(
      ({ label }) => fits(name, `Do it: ${label}`) || fits(name, `Do it again: ${label}`),
    );
    if (!check && !fix?.actions.some((action) => action.do === 'run')) {
      await press(name);
      return say(page, id, how); // a part of the room has its own names for the same checks
    }

    const run = await runOf(page, id).catch(() => undefined);
    if (fix && !fix.actions.some((action) => action.do === 'run')) return press(name);
    if (fix) {
      const card = page.getByRole('button', { name: new RegExp(`^${plain(fix.label)}`) }).first();
      const open = async () => (await card.getAttribute('aria-expanded')) === 'true';
      if (fix.actions.some((action) => action.do === 'set') && !(await open())) await card.click();
      for (const action of fix.actions) await act(page, id, action, how);
      return;
    }
    if (!check || !run || run.named) return press(name);
    // “Another way” has buttons of its own for some of what the room can do.
    const there = page.getByRole('button', { name, exact: true }).first();
    if (await there.isVisible()) await press(name);
    else await act(page, id, check.action, how);
    await say(page, id, how);
  };
}

async function act(page: Page, id: string, action: Action, how: How) {
  const press = how === 'mouse' ? withMouse(page) : withKeyboard(page);
  if (action.do === 'run') return type(page, action.on, action.command, how);
  const run = await runOf(page, id);
  const { partOf, controlsNow } = await app.room();
  const part = partOf(action);
  if (part) {
    const control = controlsNow(run.world).find((each) => same(each.action, action));
    if (!control) throw new Error(`nothing in the room does ${JSON.stringify(action)}`);
    const button = page.locator(`button[data-part="${part}"]`);
    if ((await button.getAttribute('aria-pressed')) !== 'true') await button.click();
    return press(new RegExp(`^${plain(control.label)}`));
  }
  if (action.do === 'set') return press(/^Do this part:/);
  const [on = ''] = action.at.split('/');
  if (run.world.machines?.[on]) await pick(page, on, how);
  await press((await app.names()).nameOf(run, action.at) ?? action.at);
}

const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function pick(page: Page, on: string, how: How) {
  const computer = page.getByLabel('Computer', { exact: true });
  if ((await computer.inputValue()) === on) return;
  if (how === 'mouse') await computer.selectOption({ value: on });
  else {
    await reach(page, computer);
    await page.keyboard.press('Home');
    for (let i = 0; i < 9 && (await computer.inputValue()) !== on; i++) {
      await page.keyboard.press('ArrowDown');
    }
  }
  await expect(computer).toHaveValue(on);
}

async function type(page: Page, on: string, command: string, how: How) {
  await pick(page, on, how);
  const line = page.getByRole('textbox', { name: /PS> Command$/ });
  if (how === 'mouse') await line.fill(command);
  else {
    await reach(page, line);
    await page.keyboard.insertText(command);
  }
  await page.keyboard.press('Enter');
  await expect(line).toHaveValue('');
}

const reach = (page: Page, control: Locator) =>
  tabTo(page, () => control.evaluate((el) => el === document.activeElement));

/** Answers “What does that tell you?”, when it's asked, the way somebody who read it would. */
export async function say(page: Page, id: string, how: How = 'mouse') {
  if ((await page.getByRole('button', { name: 'Add to my notes' }).count()) === 0) return;
  const [{ tickets }, { readings }, run] = await Promise.all([
    app.tickets(),
    app.read(),
    runOf(page, id),
  ]);
  const ticket = tickets.find((each) => each.id === id);
  if (!ticket) return;
  const entry = run.log.findLastIndex(({ event }) => event.do === 'act');
  const right = readings(ticket, run, entry).filter((each) => each.right);
  if (right.length === 0) return;
  for (const { says } of right) {
    const box = page.getByRole('checkbox', { name: says, exact: true });
    if (how === 'mouse') await box.check();
    else {
      await reach(page, box);
      await page.keyboard.press('Space');
    }
  }
  await (how === 'mouse' ? withMouse(page) : withKeyboard(page))('Add to my notes');
  await expect(page.getByText('Right.', { exact: true })).toBeVisible();
}

/** Sees that something is in the learner's notes. On a phone they're behind a line that says how many. */
export async function noted(page: Page, note: string | RegExp): Promise<Locator> {
  const fold = page.locator('details:not([open]) > summary').filter({ hasText: /your notes \(/ });
  if (await fold.isVisible()) await fold.click();
  const found = page.getByRole('button', { name: note });
  await expect(found).toBeVisible();
  return found;
}
