import { readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { after } from './play';
import { expect, expectSound, picture, test } from './test';

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const offer = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });
const list = (page: Page) => page.getByRole('region', { name: 'Every ticket' });

/** The learner's own clock, on a day in March 2026. The finished rounds are from the 1st on. */
const on = (page: Page, day: number, time = '12:00') =>
  page.clock.install({ time: new Date(`2026-03-${String(day).padStart(2, '0')}T${time}:00`) });

/** Every ticket there is: each has a file named after it. */
const tickets = readdirSync(new URL('../src/tickets', import.meta.url))
  .filter((file) => !/^index|\.test\./.test(file))
  .map((file) => file.replace('.ts', ''));

const site = { 'site-wont-open': ['old-record'] };
const all = {
  'site-wont-open': ['old-record', 'stale-own-entry', 'public-dns'],
  'cant-connect-from-home': ['expired-certificate', 'client-dns'],
  'blank-projector': ['wrong-source'],
};

test('a new ticket comes next, and the first one comes back', async ({ page }) => {
  await after(page, site);
  await on(page, 1, '20:00');
  await page.goto('./');
  await expect(title(page)).toHaveText('That’s enough for today');
  await expect(offer(page, 'Nothing on the projector')).toBeVisible(); // a classroom, for a change
  await expect(list(page).getByText('Round 2, with hints, tomorrow')).toBeVisible();
  await picture(page, 'today-new');
  await expectSound(page);
});

test('two days late, the ticket itself comes first', async ({ page }) => {
  await after(page, site);
  await on(page, 4);
  await page.goto('./');
  await expect(title(page)).toHaveText('Same complaint, different cause');
  await expect(offer(page, 'The learning site won’t open')).toBeVisible();
  await expect(page.getByText('Also waiting')).toBeHidden();
});

test('the day changes by itself in a tab that’s left open', async ({ page }) => {
  await after(page, site);
  await on(page, 2, '23:50');
  await page.goto('./');
  await expect(title(page)).toHaveText('Ready for a new one');
  await page.clock.runFor('20:00');
  await expect(title(page)).toHaveText('Ready for a new one'); // the 3rd: one day late
  await page.clock.runFor('24:00:00');
  await expect(title(page)).toHaveText('Same complaint, different cause');
});

test('lists what else is waiting, and where every ticket stands', async ({ page }) => {
  await after(page, all);
  await on(page, 12);
  await page.goto('./');
  await expect(
    page.getByRole('region', { name: 'Also waiting' }).getByRole('listitem'),
  ).toHaveCount(2);
  await expect(list(page).getByText('Done alone')).toHaveCount(1);
  await expect(list(page).getByText('Done with help')).toHaveCount(2);
  await expect(page.getByRole('main')).not.toContainText(/certificate|DNS|source/i); // no hints
  await picture(page, 'today-waiting');
  await expectSound(page);
});

test('says when nothing is due, and offers something anyway', async ({ page }) => {
  await after(page, Object.fromEntries(tickets.map((id) => [id, ['a', 'b', 'c']])));
  await on(page, 5);
  await page.goto('./');
  await expect(title(page)).toHaveText('Nothing is due today');
  await expect(page.getByText('is the next to come back, on Tuesday')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start' })).toBeVisible();
  await picture(page, 'today-nothing-due');
  await expectSound(page);
});

test('a review opens with words that fit every fault', async ({ page }) => {
  await after(page, all);
  await on(page, 10);
  await page.goto('./#ticket/site-wont-open');
  await expect(page.getByRole('main')).toContainText(
    'It’s the learning site. It won’t open for me',
  );
});

test.describe('when the saved record can’t be read', () => {
  test('says so, and gives the original back', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('job-prepper')) localStorage.setItem('job-prepper', '{ damaged');
    });
    await page.goto('./');
    await expect(page.getByText('Your saved progress couldn’t be read.')).toBeVisible();
    await expect(title(page)).toHaveText('Find the broken step');
    await picture(page, 'today-damaged');
    await expectSound(page);
    const saving = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save a copy of the original' }).click();
    const file = await (await saving).createReadStream();
    expect(await new Response(file as unknown as BodyInit).text()).toBe('{ damaged');
  });
});
