import type { Page } from '@playwright/test';
import { expect, expectSound, picture, test } from './test';

const screens = [
  { name: 'today', address: './', heading: 'Find the broken step' },
  { name: 'notebook', address: './#notebook', heading: 'Notebook' },
  { name: 'unknown', address: './#nope', heading: 'There’s nothing at this address' },
];

for (const { name, address, heading } of screens) {
  test(`${name} opens and is accessible`, async ({ page }) => {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page).toHaveTitle(`${heading} · Job Prepper`);
    await page.evaluate(() => document.fonts.ready);
    await picture(page, name);
    await expectSound(page);
  });
}

test('the fonts come with the app', async ({ page }) => {
  await page.goto('./');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(loaded.join()).toContain('Atkinson Hyperlegible Next');
});

test('getting around with the keyboard moves focus to the new page', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // or Tab has nowhere to go
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Notebook' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Notebook' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Notebook' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Find the broken step' })).toBeFocused();
});

test('an unknown address leads back to Today', async ({ page }) => {
  await page.goto('./#nope');
  await page.getByRole('link', { name: 'Go to Today' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find the broken step');
});

test.describe('when a screen breaks', () => {
  test.use({ expectErrors: true });

  // Plants a fault in the built app, so it needs no code that exists only for tests. The screens are
  // all in the first file. Each ticket has one of its own.
  async function breakScreen(page: Page, firstWords: string) {
    await page.route('**/index-*.js', async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      const broken = body.replace(
        new RegExp(`(["'\`])${firstWords}.*?\\1`),
        '(()=>{throw new Error("planted fault")})()',
      );
      expect(broken, 'the fault was planted').not.toBe(body);
      // Not stored, or a reload would get the broken copy back from the browser's cache.
      const headers = { 'cache-control': 'no-store' };
      await route.fulfill({ contentType: 'text/javascript', headers, body: broken });
    });
  }

  test('it says so and offers a way back', async ({ page }) => {
    await breakScreen(page, 'Nothing here yet');
    await page.goto('./#notebook');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This screen stopped working');
    await page.getByText('What the app reported').click();
    await expect(page.getByText('planted fault')).toBeVisible();
    await picture(page, 'error');
    await expectSound(page);

    await page.getByRole('link', { name: 'Go to Today' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find the broken step');
  });

  test('a broken Today offers a reload, and the reload works', async ({ page }) => {
    await breakScreen(page, 'Practise the calls');
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This screen stopped working');
    await expect(page.getByRole('link', { name: 'Go to Today' })).toHaveCount(0);

    await page.unroute('**/index-*.js');
    await page.getByRole('button', { name: 'Reload the page' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Find the broken step');
  });
});
