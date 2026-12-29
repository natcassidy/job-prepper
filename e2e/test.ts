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

/** No accessibility violations, and nothing scrolls sideways, down to 320 wide (400% zoom). */
export async function expectSound(page: Page) {
  const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, where: nodes.map((n) => n.target) }))).toEqual(
    [],
  );

  const size = page.viewportSize();
  if (!size) throw new Error('no viewport');
  for (const width of [size.width, 640, 320]) {
    await page.setViewportSize({ ...size, width });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, `sideways scroll at ${width}`).toBe(0);
  }
  await page.setViewportSize(size);
}

/** Saves a picture to look at: test-results/screens/<screen>-<size>-<theme>.png */
export async function picture(page: Page, screen: string) {
  const path = `test-results/screens/${screen}-${test.info().project.name}.png`;
  // Anything that moves, such as the cable filling, has to get where it's going first.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  const y = await page.evaluate(() => window.scrollY);
  await page.screenshot({ path, fullPage: true });
  // Taking the whole page moves it, and the browser only puts that right at its next layout. In the
  // middle of an accessibility check, that would be measured as text on the wrong background.
  await page.evaluate(async (top) => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    document.body.append(document.createComment(''));
    await frame();
    document.body.lastChild?.remove();
    window.scrollTo(0, top);
    await frame();
  }, y);
}

export { expect };
