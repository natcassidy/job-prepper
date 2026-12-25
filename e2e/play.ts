import type { Page } from '@playwright/test';

/** Finds a button by its exact name, and presses it the way the test wants to. */
export type Press = (name: string | RegExp) => Promise<void>;

export function withMouse(page: Page): Press {
  return (name) => page.getByRole('button', { name, exact: true }).first().click();
}

/** Tabs from wherever focus is until it reaches the control, as a keyboard user would. */
export function withKeyboard(page: Page): Press {
  return async (name) => {
    const button = page.getByRole('button', { name, exact: true }).first();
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
