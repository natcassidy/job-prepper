import type { Page } from '@playwright/test';
import { noted, type Press, playing, say, tabTo } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the first ticket's Guided round.

type Hands = {
  press: Press;
  choose: (name: string) => Promise<void>; // a radio button or a tick box
  write: (label: string, words: string) => Promise<void>;
};

function mouse(page: Page): Hands {
  return {
    press: playing(page, 'site-wont-open'),
    choose: (name) => page.getByLabel(name, { exact: true }).check(),
    write: (label, words) => page.getByLabel(label).fill(words),
  };
}

function keyboard(page: Page): Hands {
  return {
    press: playing(page, 'site-wont-open', 'keyboard'),
    async choose(name) {
      const box = page.getByLabel(name, { exact: true });
      if ((await box.getAttribute('type')) === 'checkbox') {
        await tabTo(page, () => box.evaluate((el) => el === document.activeElement));
        await page.keyboard.press('Space');
      } else {
        // Radio buttons are one stop for Tab, and the arrow keys move between them.
        await tabTo(page, () =>
          page.evaluate(() => (document.activeElement as HTMLInputElement).type === 'radio'),
        );
        if (await box.evaluate((el) => el === document.activeElement)) {
          await page.keyboard.press('Space');
        }
        for (let i = 0; i < 9 && !(await box.isChecked()); i++) {
          await page.keyboard.press('ArrowDown');
        }
      }
      await expect(box).toBeChecked();
    },
    async write(label, words) {
      const box = page.getByLabel(label);
      await tabTo(page, () => box.evaluate((el) => el === document.activeElement));
      await page.keyboard.type(words);
    },
  };
}

/** Plays the round. `pause` runs at each point worth a look, with a name for it. */
async function play(page: Page, hands: Hands, pause: (name: string) => Promise<void>) {
  const { press, choose, write } = hands;
  const stage = (name: string) =>
    expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'step');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The learning site won’t open');
  await pause('call');

  await press(/^Get online/);
  await stage('Check');
  await press('Open a different site');
  await expect(page.getByText('The PC is online, so the trouble is further along.')).toBeVisible();
  await press('Working');
  await press(/^Find the address/);
  await press('Look up the name');
  await pause('check');
  await press('Working');
  await expect(page.getByText('What tells you that?')).toBeVisible();
  await press('Open the server list');
  await press('Ask the DNS server directly');
  await press('Broken');
  await press(/^Get through/);
  await press('Try 10.20.4.32');
  await press('Working');
  await pause('chain');

  await press('Name the cause');
  await stage('Fix');
  await choose('The web server is down');
  await choose('It last worked on Friday');
  await press('Name the cause');
  await expect(page.getByText('Not this time.')).toBeVisible();
  await pause('name');
  await choose('The DNS record still has the old address');
  await press('Name the cause');
  await expect(page.getByText('You may be right. What would prove it?')).toBeVisible();
  await choose('This PC is being sent to the old server');
  await choose('The centre’s own DNS server gives out 10.20.4.15');
  await press('Name the cause');
  await expect(page.getByRole('heading', { name: 'Put it right' })).toBeVisible();
  await pause('fix');

  await press(/^Point the DNS record at the new server/);
  await press('Do it: Point the DNS record at the new server');
  await press('Close the ticket');
  await expect(page.getByText('Not yet.')).toBeVisible();
  await press('Open the site where it failed');
  await expect(page.getByText('so it still has the old answer saved')).toBeVisible();
  await pause('surprise');
  await press(/^Clear this PC’s saved DNS answers/);
  await press('Do it: Clear this PC’s saved DNS answers');
  await press('Open the site where it failed');
  await press('Open the site on a second computer');
  await expect(page.getByRole('listitem').filter({ hasText: 'Get an answer' })).toContainText(
    'Working',
  );
  await pause('proven');
  await press('Close the ticket');

  await stage('Write up');
  await write('What was wrong?', 'The name still pointed at the old server.');
  await write('What fixed it?', 'Pointed it at the new one and cleared the saved answer.');
  await write('What would stop it happening again?', 'Put DNS on the move checklist.');
  await pause('write-up');
  await press('Save and compare');
  await expect(page.getByText('One good answer').first()).toBeVisible();
  await choose('The record still had the old address');
  await pause('compare');
  await press('Finish');
  await expect(page).toHaveURL(/#today$/);
  await page.getByRole('link', { name: 'Notebook' }).click();
  await expect(page.getByText('Put DNS on the move checklist.')).toBeVisible();
  await pause('notebook');
}

test('the whole Guided round with the mouse, accessible at every stage', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await page.getByRole('link', { name: 'Start' }).click();
  await play(page, mouse(page), async (name) => {
    await picture(page, `guided-${name}`);
    await expectSound(page);
  });
});

test('the whole Guided round with the keyboard', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./#ticket/site-wont-open');
  await play(page, keyboard(page), async () => {});
});

test('reloading at any stage comes back to the same place', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./#ticket/site-wont-open');
  const place = () =>
    page.evaluate(() => ({
      stage: document.querySelector('nav ol [aria-current]')?.textContent,
      chain: document.querySelector('ol li button[data-step]')?.closest('ol')?.textContent,
      heading: [...document.querySelectorAll('main h2')].map((each) => each.textContent),
      typed: [...document.querySelectorAll('textarea')].map((each) => each.value),
    }));
  await play(page, mouse(page), async (name) => {
    if (name === 'name') return; // ticks aren't kept, only answers
    const before = await place();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await place(), name).toEqual(before);
  });
});

test('leaving and coming back carries on, and the address gives nothing away', async ({ page }) => {
  await page.goto('./#ticket/site-wont-open');
  await expect(page.getByText('Friday afternoon.')).toBeVisible();
  await page.getByRole('button', { name: /^Get online/ }).click();
  await page.getByRole('button', { name: 'A different site' }).click();
  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('link', { name: 'Carry on' }).click();
  await expect(page.getByRole('region', { name: 'Result', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What does that tell you?' })).toBeVisible();
  await expect(page).toHaveURL(/#ticket\/site-wont-open$/);
  await expect(page).toHaveTitle('The learning site won’t open · Job Prepper');
});

test('terms open where they’re underlined, and Escape closes them', async ({ page }) => {
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('button', { name: /^Find the address/ }).click();
  await page.getByRole('button', { name: 'DNS', exact: true }).first().click();
  const meaning = page.getByText('like service discovery with a cache. Every PC');
  await expect(meaning).toBeVisible();
  await expect(meaning).toBeInViewport({ ratio: 1 });
  await picture(page, 'term');
  await page.keyboard.press('Escape');
  await expect(meaning).toBeHidden();
});

test('arrow keys move along the chain', async ({ page }) => {
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('button', { name: /^Get online/ }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: /^Get through/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'Get through' })).toBeFocused();
});

test('a note opens the output it came from', async ({ page, viewport }) => {
  await page.goto('./#ticket/site-wont-open');
  await page.getByRole('button', { name: /^Get online/ }).click();
  await page.getByRole('button', { name: 'A different site' }).click();
  await say(page, 'site-wont-open');
  await page.getByRole('textbox', { name: /Command$/ }).fill('hostname');
  await page.keyboard.press('Enter');
  if ((viewport?.width ?? 0) < 700) await page.getByText('Dana’s words and your notes (4)').click();
  await noted(page, 'Other sites open normally').click();
  await expect(page.getByRole('region', { name: 'Result', exact: true })).toBeFocused();
});

test.describe('saved progress that can’t be read', () => {
  test('is kept, and offered back', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('job-prepper')) localStorage.setItem('job-prepper', '{ broken');
    });
    await page.goto('./');
    await expect(page.getByText('Your saved progress couldn’t be read.')).toBeVisible();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save a copy of the original' }).click();
    expect((await download).suggestedFilename()).toBe('job-prepper-progress.json');
    await picture(page, 'trouble');
    await expectSound(page);
  });
});
