import type { Page } from '@playwright/test';
import { after, noted, playing, say, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the first ticket's second and third rounds.

const beforeHints = { 'site-wont-open': ['old-record'] };
const beforeSolo = { 'site-wont-open': ['old-record', 'stale-own-entry'] };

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
  const press = playing(page, 'site-wont-open');
  const look = async (name: string) => {
    await picture(page, `hints-${name}`);
    await expectSound(page);
  };

  await press('Hint');
  await expect(page.getByText('Hint 1 of 3:')).toBeVisible();
  await press('A clearer hint');
  await press('Tell me exactly');
  await expect(page.getByText('Hint 3 of 3:')).toBeVisible();
  await press('Start checking');
  await press(/^Get online/);
  await press('Open a different site');
  await expect(page.getByText('Hint 3 of 3:')).toBeHidden();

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
  await page.getByLabel('The centre’s own DNS server gives out 10.20.4.32').check();
  await press('Name the cause');
  await press(/Remove the laptop’s own entry for the site/);
  await press('Do it: Remove the laptop’s own entry for the site');
  await press('Open the site where it failed');
  await press('Open the site on a second computer');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByRole('heading', { name: 'Looking back' })).toBeVisible();
  await look('review');
  await press('Finish');
  // It comes back in two days, on your own.
  const every = page.getByRole('region', { name: 'Every ticket' });
  await expect(every.getByRole('listitem').filter({ hasText: 'The learning site' })).toContainText(
    /Under way\s*Round 3, on your own, on \w+day/,
  );
});

test('On your own: the whole round, typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  const press = playing(page, 'site-wont-open');
  const look = async (name: string) => {
    await picture(page, `solo-${name}`);
    await expectSound(page);
  };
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
  // It asks what that means. A wrong answer teaches nothing, and doesn't give the right one.
  const reading = page.getByRole('region', { name: 'What does that tell you?' });
  await expect(console(page)).toBeFocused();
  await reading.getByRole('checkbox', { name: 'On this PC the name points to 10.20.4.15' }).check();
  await reading.getByRole('button', { name: 'Add to my notes' }).click();
  await expect(reading.getByText('so nothing went in your notes')).toBeVisible();
  await expect(reading.getByText('Being shown counts as help.')).toBeVisible();
  await say(page, 'site-wont-open');
  await expect(noted(page, 'This PC can’t find the name at all')).toBeVisible();

  await type(page, 'fix it');
  await expect(page.getByText('This console knows only some commands.')).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(console(page)).toHaveValue('Resolve-DnsName lms.centre.test');
  await page.keyboard.press('Escape');
  await type(page, 'NSLOOKUP  lms.centre.test  10.20.0.10');
  await say(page, 'site-wont-open');
  await type(page, 'gip');
  await say(page, 'site-wont-open');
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
  await page.getByLabel('The centre’s own DNS server gives out 10.20.4.32').check();
  await press('Name the cause');
  const right = page.getByRole('heading', { name: 'Put it right' });
  await expect(right).toBeFocused();
  await expect(right).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'You typed this earlier' })).toBeVisible();
  await look('fix');
  await press('Run it now');
  await press('Open the site where it failed');
  await press('Close the ticket');
  await expect(page.getByText('What you’ve tried works.')).toBeVisible();
  await page.getByLabel('Computer').selectOption('Room 12 student PC');
  await page.reload();
  await expect(page.getByLabel('Computer')).toHaveValue('other');
  await page.getByLabel('Computer').focus();
  await page.keyboard.press('/');
  await expect(console(page)).toBeFocused();
  await type(page, change);
  await press('Open the site where it failed');
  await press('Open the site on a second computer');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await expect(page.getByText('nothing in your notes showed it yet')).toBeVisible();
  await look('review');
});

test('the Guided round points at nothing until it’s asked to', async ({ page }) => {
  await page.goto('./#ticket/site-wont-open');
  const press = playing(page, 'site-wont-open');
  const loud = page.locator('main button[class*="mainButton"]:enabled');
  await press('Start checking');
  await expect(page.getByRole('heading', { name: 'Where do you want to start?' })).toBeFocused();
  await expect(page.locator('[data-step][aria-current]')).toHaveCount(0);
  await expect(loud).toHaveCount(0);
  await picture(page, 'round-one-start');
  await expectSound(page);
  for (const step of [/^Get online/, /^Find the address/, /^Get through/]) {
    await press(step);
    await expect(loud).toHaveCount(0);
    await expect(page.getByText(/^Next:/)).toHaveCount(0);
  }
  // A mark with nothing behind it is questioned, and the reply doesn't say which check to run.
  await press(/^Find the address/);
  await press('Working');
  await expect(page.getByText(/What tells you that\?.*What could you check here\?$/)).toBeVisible();
  // What a result means is asked first. Then it's said, without asking.
  await press(/^Get online/);
  await page.getByRole('button', { name: 'A different site' }).click();
  await expect(page.getByText('The PC is online, so the trouble is further along.')).toHaveCount(0);
  await say(page, 'site-wont-open');
  await expect(page.getByText('The PC is online, so the trouble is further along.')).toBeVisible();
  await expect(loud).toHaveCount(0);

  await press('Hint');
  await expect(page.getByText('Hint 1 of 3:')).toBeVisible();
  await page.getByText('Walk me through the rest').click();
  await press('Walk me through it');
  await expect(page.getByText(/^Next:/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hint' })).toHaveCount(0);
});

test('a hint on your own means done with help', async ({ page }) => {
  await after(page, beforeSolo);
  await page.goto('./#ticket/site-wont-open');
  const press = playing(page, 'site-wont-open');
  await press('Hint');
  await page.getByText('Walk me through the rest').click();
  await press('Walk me through it');
  // From here the app points the way, so follow it to the end.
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
  await type(page, 'Resolve-DnsName lms.centre.test');
  await say(page, 'site-wont-open');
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
  await list.getByLabel('Use single keys as shortcuts').uncheck();
  await list.getByRole('button', { name: 'Close' }).click();
  await page.reload();
  await page.getByRole('heading', { level: 1 }).focus();
  await page.keyboard.press('/');
  await page.keyboard.press('?');
  await expect(list).toBeHidden();
  await expect(console(page)).toBeHidden();
  // A phone has no list to open, because it has no keys.
  const link = page.getByRole('button', { name: 'Keyboard shortcuts' });
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    await expect(link).toBeHidden();
  } else {
    await link.click();
    await expect(list).toBeVisible();
  }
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
