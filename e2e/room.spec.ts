import type { Page } from '@playwright/test';
import { after, noted, playing, tabTo, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the classroom ticket, all three rounds.

const beforeHints = { 'blank-projector': ['panel-input'] };
const beforeSolo = { 'blank-projector': ['panel-input', 'pc-screen-only'] };

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `room-${round}-${name}`);
  await expectSound(page);
};

test('the classroom, Guided: one step after another', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('./');
  await page.getByRole('link', { name: 'Nothing on the projector' }).click();
  const press = playing(page, 'blank-projector');
  const look = looking(page, 'guided');
  await expect(page.getByText('Class starts in 10 minutes.')).toBeVisible();

  await look('call');
  await press(/^Send a picture/);
  await press(/^Look at the laptop’s display settings/);
  await expect(noted(page, 'The laptop finds a second screen')).toBeVisible();
  await expect(page.getByLabel('Class clock')).toContainText('Class starts in 9½ minutes.');
  await expect(page.getByText('That took half a minute.')).toBeVisible();
  await press('Working');
  await press(/^Carry it/);
  await press(/^Check both ends of the cable/);
  await press('Working');
  await press(/^Pass it on/);
  await press(/^Look at the wall panel/);
  await look('found');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The wall panel is on the wrong input').check();
  await page.getByLabel('The panel is on 2, and the laptop is in 1').check();
  await press('Name the cause');
  await press(/^Press 1 on the wall panel/);
  await press(/^Do it: Press 1 on the wall panel/);
  await expect(page.getByText('The class can start, with 8 minutes to spare.')).toBeVisible();
  await look('fixed');
  await press('Close the ticket');
  await expect(page.getByText('Before you close the ticket, see it work')).toBeVisible();
  await press('Look at the big screen with Priya');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByRole('heading', { name: 'Compare the two' })).toBeFocused();
  await expect(page.getByText('with 8 minutes to spare')).toBeVisible();
  await look('review');
});

test('the classroom, With hints: class first, cause after', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, beforeHints);
  await page.goto('./#ticket/blank-projector');
  const press = playing(page, 'blank-projector');
  const look = looking(page, 'hints');

  const clock = page.getByLabel('Class clock');
  await press('Start the class another way');
  await look('ways');
  await press(/^Try the spare cable, then put this one back/);
  await expect(page.getByRole('region', { name: 'Result' })).toContainText('No signal');
  await expect(clock).toContainText('Class starts in 9 minutes.');
  await press(/^Show the room’s own PC on the big screen/);
  await expect(clock).toContainText('The class can start, with 6 minutes to spare.');
  await expect(
    page.getByText('This is how it looked while you tried it, and the class can have it for now.'),
  ).toBeVisible();
  await look('going');

  // The run carries on. Pressing something in the room opens its step.
  await press(/^Laptop/);
  await expect(page.getByRole('heading', { name: 'Send a picture' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Laptop' })).toBeFocused();
  await press('Look at the laptop’s display settings');
  await expect(clock).toContainText('The class can start, with 6 minutes to spare.');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Windows is keeping the picture on the laptop').check();
  await page.getByLabel('The laptop finds a second screen').check();
  await press('Name the cause');
  await expect(page.getByText('What is the laptop doing with its picture?')).toBeVisible();
  await page.getByLabel('The laptop is set to “PC screen only”').check();
  await press('Name the cause');
  await press(/Set the laptop to Duplicate$/);
  await press('Do it: Set the laptop to Duplicate');
  await press('Look at the big screen with Priya');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the classroom, On your own: with the keyboard only, by names and text', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, beforeSolo);
  await page.goto('./#ticket/blank-projector');
  await page.getByRole('heading', { level: 1 }).focus();
  const press = playing(page, 'blank-projector', 'keyboard');
  const look = looking(page, 'solo');

  await page.keyboard.press('/');
  await expect(page.getByRole('heading', { name: 'Laptop' })).toBeFocused();
  // The drawing says in words what it shows.
  const room = page.getByRole('figure');
  await expect(room).toContainText('Big screen: “No signal”.');
  await expect(room).toContainText('Laptop: Not looked at.');
  await press(/^Look at its display settings/);
  await expect(room).toContainText('Laptop: Finds only its own screen.');

  await press(/^HDMI cable/);
  await expect(page.getByRole('heading', { name: 'HDMI cable' })).toBeFocused();
  await press(/^Swap in the spare, and leave it in/);
  await expect(page.getByText('so you haven’t done it yet')).toBeVisible();
  await look('held');
  await press(/^Try the spare cable, then put this one back/);
  await expect(noted(page, 'With the spare cable, Priya’s slides come up')).toBeVisible();
  await expect(page.getByLabel('Class clock')).toContainText('with 8½ minutes to spare.');
  await look('proven');
  await press('Broken');
  await press('Name the cause');

  for (const label of [
    'The HDMI cable has failed',
    'With the spare cable, Priya’s slides come up',
  ]) {
    const box = page.getByLabel(label);
    if ((await box.getAttribute('type')) === 'radio') {
      await tabTo(page, () =>
        page.evaluate(() => (document.activeElement as HTMLInputElement)?.type === 'radio'),
      );
      for (let i = 0; i < 8 && !(await box.isChecked()); i++) {
        await page.keyboard.press(i === 0 ? 'Space' : 'ArrowDown');
      }
    } else {
      await tabTo(page, () => box.evaluate((el) => el === document.activeElement));
      await page.keyboard.press('Space');
    }
    await expect(box).toBeChecked();
  }
  await press('Name the cause');
  // What was held is one of the cards, so it isn't offered twice.
  await expect(page.getByText('You wanted to do this earlier')).toHaveCount(0);
  await press(/Swap in the spare cable and take the first one out$/);
  await press(/^Do it: Swap in the spare cable/);
  await expect(room).toContainText('Big screen: Priya’s slides.');
  await look('fixed');
  await press('Look at the big screen with Priya');
  await press('Close the ticket');
  await expect(page.getByLabel('What was wrong?')).toBeVisible();
});

test('running out of time ends in a late class, not a dead end', async ({ page }) => {
  await after(page, beforeHints);
  await page.goto('./#ticket/blank-projector');
  const press = playing(page, 'blank-projector');
  await press(/^Show it/);
  for (let i = 0; i < 3; i++) await press(/Turn the projector off and on/);
  const clock = page.getByLabel('Class clock');
  await expect(clock).toContainText('The class should have started 2 minutes ago.');
  // Said where the result is too, because the clock may have scrolled away.
  await expect(page.getByText('I’ll have to start without it.')).toHaveCount(2);
  await picture(page, 'room-late');
  await press('Start the class another way');
  await press(/^Show the room’s own PC on the big screen/);
  await expect(clock).toContainText('The class can start, 5 minutes late.');
});

test('Today offers the next round of the ticket just played', async ({ page }) => {
  await after(page, beforeHints);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Same complaint, different cause',
  );
  await expect(page.getByRole('heading', { name: 'Nothing on the projector' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'The learning site won’t open' })).toBeVisible();
});
