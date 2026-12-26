import { gzipSync } from 'node:zlib';
import { after, withMouse } from './play';
import { expect, expectSound, picture, test } from './test';

// At 1.6 megabits a second, with 150 ms for each trip, two seconds is about 300 kB.
test('is small enough to start in two seconds on a slow connection', async ({ page }) => {
  const sizes: number[] = [];
  let starting = true; // until everything the first screen waits for has come
  page.on('response', async (response) => {
    // Fonts don't hold anything up, and are compressed already.
    if (!starting || response.url().endsWith('.woff2')) return;
    sizes.push(gzipSync(await response.body()).length);
  });
  page.on('load', () => {
    starting = false;
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(sizes.length).toBeGreaterThanOrEqual(3);
  expect(sizes.reduce((sum, size) => sum + size, 0) / 1000).toBeLessThan(300);
});

test('carries on without a connection once it has opened', async ({ page, context }) => {
  await after(page, { 'site-wont-open': ['old-record', 'stale-own-entry'] });
  // The browser asks for the tab's icon again on every page. That one doesn't matter.
  const icon = { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' };
  await page.route('**/mark.svg', (route) => route.fulfill(icon));
  await page.goto('./');
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);

  await page.getByRole('link', { name: 'The learning site won’t open' }).click();
  const press = withMouse(page);
  await press(/^Get online/);
  await page.getByRole('textbox', { name: /PS> Command$/ }).fill('ipconfig /all');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('log')).toContainText('DNS Servers');
  const fonts = await page.evaluate(() =>
    [...document.fonts].map(({ family, status }) => `${family}: ${status}`),
  );
  expect(fonts.join()).toMatch(/Mono Variable"?: loaded/);
  expect(fonts.join()).not.toContain('error');
  await page.getByRole('link', { name: 'Notebook' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notebook');
});

test.describe('when a ticket can’t be fetched', () => {
  test.use({ expectErrors: true });

  test('it says so, and fetches it once it can', async ({ page }) => {
    const file = '**/site-not-safe-*.js';
    await page.route(file, (route) => route.abort());
    await page.goto('./#ticket/site-not-safe');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('This couldn’t be fetched');
    await picture(page, 'not-fetched');
    await expectSound(page);

    await page.getByRole('link', { name: 'Go to Today' }).click();
    await expect(title).toHaveText('Find the broken step');
    await page.unroute(file);
    await page.goBack();
    await page.reload();
    await expect(title).toHaveText('It says the site isn’t safe');
  });
});
