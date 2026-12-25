import type { Page } from '@playwright/test';
import { after } from './play';
import { expect, expectSound, picture, test } from './test';

const runs = {
  'site-wont-open': ['old-record', 'stale-own-entry', 'public-dns'],
  'blank-projector': ['wrong-source'],
};
const writeUps = [
  {
    ticket: 'site-wont-open',
    round: 'guided',
    at: '2026-03-01T09:00:00.000Z',
    what: 'The name still pointed at the old server.',
    fix: 'Pointed it at the new one.',
    prevent: 'Put DNS on the move checklist.',
  },
  {
    ticket: 'site-wont-open',
    round: 'hints',
    at: '2026-03-02T09:00:00.000Z',
    what: 'The laptop had its own old answer.',
    fix: 'Took the line out.',
    prevent: 'Look there when a machine is handed over.',
  },
];

const part = async (page: Page, name: string) => {
  await page
    .getByRole('navigation', { name: 'Parts of the Notebook' })
    .getByRole('button', { name })
    .click();
  return page.getByRole('region', { name });
};

const kept = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('job-prepper') ?? 'null'));

test.beforeEach(async ({ page }) => {
  await after(page, runs, { writeUps });
});

test('a write-up can be put in better words', async ({ page }) => {
  await page.goto('./#notebook');
  await expect(page.getByRole('article')).toHaveCount(2);
  await picture(page, 'notebook-write-ups');
  await expectSound(page);

  const latest = page.getByRole('article').first();
  await latest.getByRole('button', { name: /^Change the words/ }).click();
  await expect(latest.getByLabel('What was wrong')).toBeFocused();
  await latest.getByLabel('What was wrong').fill('');
  await expect(latest.getByRole('button', { name: 'Save' })).toBeDisabled();
  await latest.getByLabel('What was wrong').fill('Its own list still had the old address.');
  await picture(page, 'notebook-edit');
  await expectSound(page);
  await latest.getByRole('button', { name: 'Save' }).click();
  await expect(latest.getByRole('button', { name: /^Change the words/ })).toBeFocused();
  await page.reload();
  await expect(page.getByText('Its own list still had the old address.')).toBeVisible();
  await expect(page.getByText('The name still pointed at the old server.')).toBeVisible();
});

test('commands, terms and skills are collected along the way', async ({ page }) => {
  await page.goto('./#notebook');
  const commands = await part(page, 'Commands');
  await expect(commands.getByRole('heading', { name: 'Resolve-DnsName' })).toBeVisible();
  await expect(commands.getByRole('link', { name: /Resolve-DnsName/ })).toHaveAttribute(
    'href',
    /^https:\/\/learn\.microsoft\.com\//,
  );
  await picture(page, 'notebook-commands');
  await expectSound(page);

  const terms = await part(page, 'Terms');
  await expect(terms.getByText('DNS record', { exact: true })).toBeVisible();
  await expect(terms.getByText('VPN', { exact: true })).toBeHidden(); // hasn't come up
  await picture(page, 'notebook-terms');
  await expectSound(page);

  const skills = await part(page, 'Skills');
  const dns = skills.getByRole('listitem').filter({ hasText: 'DNS' });
  await expect(dns).toContainText('Done alone');
  await expect(skills.getByRole('heading', { name: 'Not covered yet' })).toBeVisible();
  await picture(page, 'notebook-skills');
  await expectSound(page);
});

test('search looks through everything at once', async ({ page }) => {
  await page.goto('./#notebook');
  await page.getByRole('searchbox', { name: 'Search' }).fill('dns');
  await expect(page.getByRole('region', { name: 'Write-ups' }).getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Commands' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Terms' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Skills' })).toBeVisible();
  await picture(page, 'notebook-search');
  await expectSound(page);

  await page.getByRole('searchbox', { name: 'Search' }).fill('zebra');
  await expect(page.getByText('Nothing in your Notebook matches “zebra”.')).toBeVisible();
  await part(page, 'Skills');
  await expect(page.getByRole('searchbox', { name: 'Search' })).toHaveValue('');
});

test('a copy, a clear and a load give back exactly what was there', async ({ page }) => {
  await page.goto('./#notebook');
  // Opening the app doesn't rewrite the record, so make one small change first.
  await page
    .getByRole('button', { name: /^Change the words/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const before = await kept(page);

  const progress = await part(page, 'Your progress');
  await expect(progress).toContainText('4 finished runs, the last from March 3, 2026');
  await picture(page, 'notebook-progress');
  await expectSound(page);
  const saving = page.waitForEvent('download');
  await progress.getByRole('button', { name: 'Save a copy' }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toMatch(/^job-prepper-\d{4}-\d\d-\d\d\.json$/);
  const path = await file.path();

  await progress.getByRole('button', { name: 'Clear everything' }).click();
  const asking = page.getByRole('dialog', { name: 'Delete everything?' });
  await expect(asking).toContainText('There’s no way to get it back');
  await picture(page, 'notebook-clear');
  await expectSound(page);
  await page.keyboard.press('Escape');
  await expect(asking).toBeHidden();
  expect(await kept(page)).toEqual(before);
  await progress.getByRole('button', { name: 'Clear everything' }).click();
  await asking.getByRole('button', { name: 'Delete everything' }).click();
  await expect(progress).toContainText('There’s nothing to save yet.');
  await expect(progress.getByText('Everything has been deleted')).toBeFocused();
  expect(await kept(page)).toBeNull();

  await progress.getByLabel('A copy to load').setInputFiles(path);
  const loading = page.getByRole('dialog', { name: 'Replace your progress with this copy?' });
  await expect(loading).toContainText('4 finished runs');
  await expect(loading).toContainText('This browser has nothing yet.');
  await loading.getByRole('button', { name: 'Replace it' }).click();
  await expect(progress).toContainText('Loaded.');
  expect(await kept(page)).toEqual(before);

  // Over the top of something, it warns, and offers to save that first.
  await progress.getByLabel('A copy to load').setInputFiles(path);
  await expect(loading).toContainText('replaces all of it');
  await expect(loading.getByRole('button', { name: /^Save a copy of what’s here/ })).toBeVisible();
  await picture(page, 'notebook-load');
  await expectSound(page);
  await loading.getByRole('button', { name: 'Cancel' }).click();

  const other = { name: 'holiday.json', mimeType: 'application/json', buffer: Buffer.from('{}') };
  await progress.getByLabel('A copy to load').setInputFiles(other);
  await expect(progress).toContainText('“holiday.json” isn’t a copy this app can read');
  expect(await kept(page)).toEqual(before);
});

test('a record that couldn’t be read is still here to save', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('job-prepper-unreadable', '{ damaged'));
  await page.goto('./#notebook');
  const progress = await part(page, 'Your progress');
  await expect(progress).toContainText('an older record here that couldn’t be read');
  const saving = page.waitForEvent('download');
  await progress.getByRole('button', { name: 'Save the unreadable record' }).click();
  expect((await saving).suggestedFilename()).toBe('job-prepper-unreadable-1.json');
  await picture(page, 'notebook-damaged');
  await expectSound(page);
});
