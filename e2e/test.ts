import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

/** Every test also fails if the page logs an error or asks any other site for anything. */
export const test = base.extend<{ quietPage: undefined; expectErrors: boolean }>({
  expectErrors: [false, { option: true }],
  quietPage: [
    async ({ page, baseURL, expectErrors }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()}`);
      });
      const outside: string[] = [];
      const home = new URL(baseURL ?? '').origin;
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol.startsWith('http') && url.origin !== home) outside.push(request.url());
      });
      await use(undefined);
      expect(outside, 'requests to other sites').toEqual([]);
      if (!expectErrors) expect(problems, 'errors on the page').toEqual([]);
    },
    { auto: true },
  ],
});

/** No accessibility violations, and nothing scrolls sideways, down to the narrowest it's made for. */
export async function expectSound(page: Page) {
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, where: nodes.map((n) => n.target) }))).toEqual(
    [],
  );

  const size = page.viewportSize();
  if (!size) throw new Error('no viewport');
  for (const width of [size.width, 1920, 1100]) {
    await page.setViewportSize({ ...size, width });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `sideways scroll at ${width}`).toBe(0);
  }
  await page.setViewportSize(size);
}

/** Saves a picture to look at: test-results/screens/<screen>-<theme>.png */
export async function picture(page: Page, screen: string) {
  // Anything that moves has to get where it's going first.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  await page.screenshot({ path: `test-results/screens/${screen}-${test.info().project.name}.png` });
}

export { expect };
