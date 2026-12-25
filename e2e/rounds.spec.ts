import type { Page } from '@playwright/test';
import { withMouse } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the first ticket's second and third rounds.

/** Starts with some rounds already finished, as the app itself saves them. */
async function after(page: Page, rounds: ['old-record' | 'stale-own-entry', 'guided' | 'hints'][]) {
  const runs = rounds.map(([cause, round], i) => ({
    ticket: 'site-wont-open',
    cause,
    round,
    at: `2026-03-0${i + 1}T09:00:00.000Z`,
    helped: false,
    wrong: 0,
  }));
  const saved = { version: 1, current: {}, runs, writeUps: [], settings: {} };
  await page.addInitScript((text) => {
    if (!localStorage.getItem('job-prepper')) localStorage.setItem('job-prepper', text);
  }, JSON.stringify(saved));
}

const beforeHints = [['old-record', 'guided']] as Parameters<typeof after>[1];
const beforeSolo = [...beforeHints, ['stale-own-entry', 'hints']] as Parameters<typeof after>[1];

async function writeUp(page: Page) {
  await page.getByLabel('What was wrong?').fill('One.');
  await page.getByLabel('What fixed it?').fill('Two.');
  await page.getByLabel('What would stop it happening again?').fill('Three.');
  await page.getByRole('button', { name: 'Save and compare' }).click();
}

const console = (page: Page) => page.getByRole('textbox', { name: /PS> Command$/ });

async function type(page: Page, command: string) {
  await console(page).fill(command);
  await page.keyboard.press('Enter');
}

test('With hints: the whole round, choosing what to check', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, beforeHints);
  await page.goto('./');
  await picture(page, 'today-hints');
  await page.getByRole('link', { name: 'Start' }).click();
  const press = withMouse(page);
  const look = async (name: string) => {
    await picture(page, `hints-${name}`);
    await expectSound(page);
  };

  await press('Is it only you, or other people too?');
  await press('Hint');
  await expect(page.getByText('Hint 1 of 3:')).toBeVisible();
  await press('A clearer hint');
  await press('Tell me exactly');
  await expect(page.getByText('Hint 3 of 3: Ask: “Has anything changed')).toBeVisible();
  await press('Has anything changed on your computer?');
  await expect(page.getByText('Hint 3 of 3:')).toBeHidden();
  await press('Start checking');

  await press(/^Find the address/);
  await press('Look up the name');
  await expect(page.getByText('where the browser is going')).toBeHidden();
  await page.getByText('Ask why').click();
  await expect(page.getByText('where the browser is going')).toBeVisible();
  await look('check');
  await press('Ask the DNS server directly');
  await press('Broken');
  await expect(page.getByText('What tells you that?')).toBeVisible();
  await press('Read the PC’s own address list');
  await press('Broken');
  await press('Name the cause');

  await page.getByLabel('The laptop has its own out-of-date entry for the site').check();
  await page.getByLabel('This laptop has its own entry for the site: 10.20.4.15').check();
  await press('Name the cause');
  await expect(page.getByText('How do you know that entry is out of date?')).toBeVisible();
  await page.getByLabel('The DNS server gives out 10.20.4.32').check();
  await press('Name the cause');
  await press(/Remove the laptop’s own entry for the site/);
  await press('Do it: Remove the laptop’s own entry for the site');
  await press('Open the site on the caller’s computer');
  await press('Open the site on a second computer');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByRole('heading', { name: 'Looking back' })).toBeVisible();
  await look('review');
  await press('Finish');
  await expect(page.getByText('You type the checks yourself.')).toBeVisible();
});

test('On your own: the whole round, typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  const press = withMouse(page);
  const look = async (name: string) => {
    await picture(page, `solo-${name}`);
    await expectSound(page);
  };
  await press('What does the screen say?');
  await page.getByRole('heading', { level: 1 }).focus();

  await page.keyboard.press('/');
  await expect(console(page)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Look up the name' })).toBeHidden();
  await page.keyboard.type('Resolve-D');
  await page.keyboard.press('Tab');
  await expect(console(page)).toHaveValue('Resolve-DnsName');
  await page.keyboard.type(' lms.centre.test');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('log')).toContainText('DNS name does not exist');
  await expect(
    page.getByText('In your notes now: This PC can’t find the name at all.'),
  ).toBeVisible();
  await expect(console(page)).toBeFocused();

  await type(page, 'fix it');
  await expect(page.getByText('This console knows only some commands.')).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(console(page)).toHaveValue('Resolve-DnsName lms.centre.test');
  await page.keyboard.press('Escape');
  await type(page, 'NSLOOKUP  lms.centre.test  10.20.0.10');
  await type(page, 'gip');
  await look('console');

  const change = 'Set-DnsClientServerAddress –InterfaceAlias “Ethernet” –Reset';
  await type(page, change);
  await expect(page.getByRole('log')).toContainText('That would change something');
  // What the console said about a line stays with it, after the next one too.
  await type(page, 'hostname');
  await expect(page.getByRole('log')).toContainText('That would change something');

  // Allowed without evidence here, and remembered.
  await press(/^Get online/);
  await press('Working');
  await press(/^Find the address/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('These PCs ask a DNS server that doesn’t know the site').check();
  await page.getByLabel('This PC asks 8.8.8.8, a public DNS server').check();
  await page.getByLabel('The DNS server gives out 10.20.4.32').check();
  await press('Name the cause');
  const right = page.getByRole('heading', { name: 'Put it right' });
  await expect(right).toBeFocused();
  await expect(right).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'You typed this earlier' })).toBeVisible();
  await look('fix');
  await press('Run it now');
  await press('Open the site on the caller’s computer');
  await press('Close the ticket');
  await expect(page.getByText('It works where it failed.')).toBeVisible();
  await page.getByLabel('Computer').selectOption('Room 12 student PC');
  await page.reload();
  await expect(page.getByLabel('Computer')).toHaveValue('other');
  await type(page, change);
  await press('Open the site on the caller’s computer');
  await press('Open the site on a second computer');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await expect(page.getByText('nothing in your notes showed it yet')).toBeVisible();
  await look('review');
});

test('a hint on your own means done with help', async ({ page }) => {
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  const press = withMouse(page);
  await press('Hint');
  await page.getByText('Show me the rest').click();
  await press('Show me');
  // From here it's the Guided round's own guide, so follow it to the end.
  for (let i = 0; i < 40; i++) {
    if (await page.getByLabel('What was wrong?').isVisible()) break;
    if (await page.getByRole('heading', { name: 'Name the cause' }).isVisible()) {
      await page.getByLabel('These PCs ask a DNS server that doesn’t know the site').check();
      await page.getByLabel('This PC asks 8.8.8.8, a public DNS server').check();
      await page.getByLabel('This PC can’t find the name at all').check();
      await press('Name the cause');
      continue;
    }
    const step = page.locator('main button[class*="mainButton"]:enabled');
    if ((await step.count()) > 0) await step.first().click();
    else
      await press(
        (await page.getByText(/^Next: mark/).textContent())?.includes('broken')
          ? 'Broken'
          : 'Working',
      );
  }
  await writeUp(page);
  await expect(page.getByText('Done with help.')).toBeVisible();
});

test('Copy for Claude takes the question and what’s been found', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await after(page, beforeHints);
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('button', { name: /^Find the address/ }).click();
  await page.getByRole('button', { name: 'Look up the name' }).click();
  await page.getByText('Ask why').click();
  await page.getByLabel('Still wondering? Ask Claude').fill('What is a TTL?');
  await page.getByRole('button', { name: 'Copy for Claude' }).click();
  await expect(page.getByText('Copied. Paste it into Claude.')).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('What is a TTL?');
  expect(text).toContain('PS> Resolve-DnsName lms.centre.test');
  expect(text).not.toContain('own entry');
});

test('the single-key shortcuts can be turned off', async ({ page }) => {
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('heading', { level: 1 }).focus();
  await page.keyboard.press('?');
  const list = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(list).toBeVisible();
  await picture(page, 'shortcuts');
  await expectSound(page);
  await list.getByLabel('Use the single keys / and ?').uncheck();
  await list.getByRole('button', { name: 'Close' }).click();
  await page.reload();
  await page.getByRole('heading', { level: 1 }).focus();
  await page.keyboard.press('/');
  await page.keyboard.press('?');
  await expect(list).toBeHidden();
  await expect(console(page)).toBeHidden();
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await expect(list).toBeVisible();
});

test('a half-typed line survives turning the screen', async ({ page }) => {
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('button', { name: /^Get online/ }).click();
  await console(page).fill('Resolve-DnsName');
  for (const width of [500, 1000]) {
    await page.setViewportSize({ width, height: 700 });
    await expect(console(page)).toHaveValue('Resolve-DnsName');
    await expect(console(page)).toBeFocused();
  }
});

test('the console leaves typing alone, and never traps the Tab key', async ({ page }) => {
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('button', { name: /^Get online/ }).click();
  const line = console(page);
  for (const [name, value] of Object.entries({
    autocapitalize: 'none',
    autocorrect: 'off',
    autocomplete: 'off',
    spellcheck: 'false',
  })) {
    await expect(line).toHaveAttribute(name, value);
  }
  await line.fill('Get-Net');
  await page.keyboard.press('Tab');
  await expect(line).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(line).toHaveValue('');
  await page.keyboard.press('Tab');
  await expect(line).not.toBeFocused();
});
