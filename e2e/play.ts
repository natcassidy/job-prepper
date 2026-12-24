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
