import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { after, type Press, tabTo, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this works three tickets at once, each with the cause of its first round.

const met = {
  'site-wont-open': ['old-record'],
  'cant-connect-from-home': ['expired'],
  'blank-projector': ['panel-input'],
};

const cards: { title: string }[] = JSON.parse(
  readFileSync(new URL('../src/tickets/shared/cards.json', import.meta.url), 'utf8'),
);

const look = async (page: Page, name: string) => {
  await picture(page, `shift-${name}`);
  await expectSound(page);
};
const calls = (page: Page) => page.getByRole('region', { name: 'Your other calls' });
const card = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
const title = (page: Page) => page.getByRole('heading', { level: 1 });

/** Names the cause by what the choices say. */
async function name(page: Page, press: Press, ...labels: string[]) {
  await press('Name the cause');
  for (const label of labels) await page.getByLabel(label).check();
  await press('Name the cause');
}

test('a whole shift: three calls, in an order of your own', async ({ page }) => {
  test.setTimeout(90_000);
  // The second it begins settles the order of the calls, and with it who tries again first.
  await page.clock.setFixedTime(new Date('2026-03-09T09:00:00'));
  await after(page, met);
  await page.goto('./');
  const press = withMouse(page);
  await look(page, 'today');
  await page.getByRole('link', { name: 'A mixed shift' }).click();
  await expect(title(page)).toHaveText('A mixed shift');
  await look(page, 'before');
  await press('Start the shift');

  // The callers' own words, and nothing about what it is.
  await expect(title(page)).toHaveText('Your three calls');
  for (const { title } of cards) {
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
  }
  await expect(card(page, 'Priya')).toContainText('You haven’t talked to Priya yet.');
  await look(page, 'queue');

  // Elena first. That leaves a class and the whole centre waiting.
  await page.getByRole('link', { name: 'Talk to Elena' }).click();
  await press('Is it only you, or other people working from home too?');
  await press('Start checking');
  await press(/^Find the VPN server/);
  await press('Look up the VPN server’s name');
  await press(/^Reach it/);
  await press('Test port 443 on the VPN server');
  await press(/^Trust it/);
  await press('Read the event log');
  await press('Open the certificate the server shows');
  await expect(calls(page)).toContainText('4 minutes in.');
  await look(page, 'working');

  // Someone else can come first at any time, and the first one stays as it was.
  await calls(page).getByRole('link', { name: 'Priya' }).click();
  await expect(page.getByLabel('Class clock')).toContainText('Class starts in 6 minutes.');
  await press('Get the class going');
  await press(/^Show the room’s own PC on the big screen/);
  await expect(page.getByLabel('Class clock')).toContainText('with 3 minutes to spare');

  await page.getByRole('link', { name: 'All three calls' }).click();
  await expect(card(page, 'Priya')).toContainText('The class can start.');
  await expect(card(page, 'Elena')).toContainText('You’ve started on this one.');
  await page.reload();
  await expect(card(page, 'Priya')).toContainText('The class can start.');

  // Dana's is for everyone.
  await page.getByRole('link', { name: 'Talk to Dana' }).click();
  await press('Is it only you, or other people too?');
  await press('Start checking');
  await press(/^Find the address/);
  await press('Look up the name');
  await press('Open the server list');
  await press('Ask the DNS server directly');
  await expect(calls(page).getByRole('status')).toBeEmpty();
  await press('Broken');
  await name(
    page,
    press,
    'The DNS record still has the old address',
    'This PC is being sent to the old server',
    'The centre’s own DNS server gives out 10.20.4.15',
  );
  await press(/Point the DNS record at the new server$/);
  await press('Do it: Point the DNS record at the new server');
  // Some minutes after they last heard anything, a caller tries again.
  await press(/Clear this PC’s saved DNS answers$/);
  await press('Do it: Clear this PC’s saved DNS answers');
  await expect(calls(page).getByRole('status')).toContainText('Elena tried again:');
  await expect(page.getByRole('region', { name: 'Result' })).toContainText('Meanwhile, Elena:');
  await look(page, 'chased');
  await press('Open the site where it failed');
  await expect(page.getByRole('region', { name: 'Result' })).not.toContainText('Meanwhile');
  await press('Open the site on a second computer');
  await press('Close the ticket');
  await writeUp(page);
  await press('Finish');

  await expect(title(page)).toHaveText('Your three calls');
  await expect(card(page, 'Dana')).toContainText('Closed and written up.');
  await expect(card(page, 'Elena')).toContainText(/minutes? ago: “|Just now: “/);
  await look(page, 'queue-later');
  await page.getByRole('link', { name: 'Go back to Priya' }).click();
  await look(page, 'class-later');
  await press(/^Carry it/);
  await press(/^Check both ends of the cable/);
  await press(/^Pass it on/);
  await press(/^Look at the wall panel/);
  await press('Broken');
  await name(
    page,
    press,
    'The wall panel is on the wrong input',
    'The panel is on 2, and the laptop is in 1',
  );
  await press(/Press 1 on the wall panel$/);
  await press('Do it: Press 1 on the wall panel');
  await press('Look at the big screen with Priya');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('of it went on your other calls.')).toBeVisible();
  await press('Finish');

  await page.getByRole('link', { name: 'Go back to Elena' }).click();
  await press('Broken');
  await name(
    page,
    press,
    'The VPN server’s certificate has expired',
    'The server’s certificate ran out yesterday',
  );
  await press(/Put in a new certificate/);
  await press('Do it: Put in a new certificate made out to vpn.centre.test');
  await press('Connect the VPN on Elena’s laptop');
  await press('Open the learning site on her laptop');
  await press('Connect the VPN on Marcus’s laptop');
  await press('Close the ticket');
  await writeUp(page);
  await press('Finish');

  // The look back. Their words come first, and ours after.
  await expect(title(page)).toHaveText('The shift is over');
  await expect(page.getByRole('heading', { name: 'How it looks to us' })).toBeHidden();
  await look(page, 'over');
  await page.getByLabel(/^Why did you take them in that order/).fill('The class was close.');
  await press('Save and compare');
  const ours = page.getByRole('region', { name: 'How it looks to us' });
  await expect(ours).toContainText(
    'While people were still waiting for Priya and Dana, you spent 4 minutes on Elena’s call.',
  );
  await expect(ours.getByRole('heading')).toBeFocused();
  await look(page, 'compared');
  await press('Finish the shift');

  await expect(page).toHaveURL(/#today$/);
  // The rounds that were due are still due.
  await expect(page.getByText('A mixed shift')).toBeVisible();
  await page.getByRole('link', { name: 'Notebook' }).click();
  await page
    .getByRole('navigation', { name: 'Parts of the Notebook' })
    .getByRole('button', { name: 'Shifts' })
    .click();
  await expect(page.getByText('The class was close.')).toBeVisible();
  await look(page, 'notebook');
});

test('a shift can be left and picked up again, from Today', async ({ page }) => {
  await after(page, met);
  await page.goto('./#shift');
  const press = withMouse(page);
  await press('Start the shift');
  await page.getByRole('link', { name: 'Talk to Priya' }).click();
  await press('What does the big screen say?');
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(title(page)).toHaveText('Your shift isn’t over');
  await expect(page.getByText('All three calls are still open.')).toBeVisible();
  await look(page, 'today-unfinished');
  await page.reload();
  await page.getByRole('link', { name: 'Carry on' }).click();
  await expect(card(page, 'Priya')).toContainText('You’ve talked, and haven’t started.');

  // The ticket by itself is somewhere else, with a round of its own.
  await page.goto('./#ticket/blank-projector');
  await expect(calls(page)).toBeHidden();
  await expect(page.getByText('Priya’s call from your shift is kept apart')).toBeVisible();
  await page.goto('./#shift/blank-projector');
  await expect(calls(page)).toBeVisible();
  await page.goto('./#shift/echo');
  await expect(title(page)).toHaveText('There’s nothing at this address');
});

test('a shift with the keyboard only', async ({ page }) => {
  await after(page, met);
  await page.goto('./#shift');
  await title(page).focus();
  const press = withKeyboard(page);
  const follow = async (name: string) => {
    const link = page.getByRole('link', { name, exact: true });
    await tabTo(page, () => link.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Enter');
  };
  await press('Start the shift');
  await expect(title(page)).toBeFocused();
  await follow('Talk to Priya');
  await expect(title(page)).toBeFocused();
  await press('What does the big screen say?');
  await title(page).focus();
  await follow('Dana');
  await expect(title(page)).toBeFocused();
  await press('Is it only you, or other people too?');
  await title(page).focus();
  await follow('All three calls');
  await expect(title(page)).toHaveText('Your three calls');
  await expect(title(page)).toBeFocused();
});

test('a shift waits until there are three tickets for it', async ({ page }) => {
  await after(page, { 'site-wont-open': ['old-record'] });
  await page.goto('./');
  await expect(page.getByText('It opens after a round of two more tickets.')).toBeVisible();
  await page.getByRole('link', { name: 'A mixed shift' }).click();
  await expect(page.getByText('Not yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start the shift' })).toBeHidden();
  await look(page, 'not-yet');
});
