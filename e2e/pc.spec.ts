import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the sixth ticket.

const id = 'pc-wont-let-me-in';
const [first, second] = ['lost-trust', 'cable-out'];

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `pc-${round}-${name}`);
  await expectSound(page);
};

test('the classroom PC, Guided: it’s the PC that isn’t let in', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'guided');

  await press('What are you trying to get into, and what does it say?');
  await press('Can anyone else get in on that PC?');
  await look('ask');
  await press('Go to “Be on the network”');
  await press('Check the PC’s network card');
  await press('Working');
  await press('Go to “Find the domain”');
  await press('See if the domain controller replies to the PC');
  await press('Working');
  await press('Go to “Be known to the domain”');
  await press('Test whether the domain accepts the PC');
  await look('channel');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The PC and the domain no longer agree').check();
  await page.getByLabel('The PC reaches the domain, and the domain doesn’t accept it').check();
  await press('Name the cause');
  await press(/^Do it: Give the PC and the domain a new password/);
  await look('fix');
  await press('Watch Dana sign in on the PC');
  await press('Open the learning site on the PC');
  await press('Turn the PC off at the wall and on again, then have Priya sign in');
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the classroom PC, With hints: it lets one person in', async ({ page }) => {
  await after(page, { [id]: [first] });
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'hints');

  await press('Can anyone else get in on that PC?');
  await press('Start checking');
  await press(/^Accept the person/);
  await press('Ask Priya to sign in on the PC');
  await look('priya');
  await press('Look at Dana’s account');
  await press(/^Be on the network/);
  await press('Check the PC’s network card');
  await press('Look where the network cable goes');
  await look('cable');
  await press('Open the list of wall sockets');
  await press('Broken');
  await press('Name the cause');
  await page.getByRole('radio', { name: 'The PC isn’t connected to the network' }).check();
  await page.getByLabel('The PC is plugged into a wall socket that leads nowhere').check();
  await press('Name the cause');
  await press(/Give Dana a new password/);
  await press(/^Do it: Give Dana a new password/);
  await press('Watch Dana sign in on the PC');
  await expect(page.getByRole('button', { name: /^Still fails: Watch Dana/ })).toBeVisible();
  await look('not-her');
  await press(/Move the PC’s network cable/);
  await press(/^Do it: Move the PC’s network cable/);
  await press('Watch Dana sign in on the PC');
  await press('Open the learning site on the PC');
  await press('Turn the PC off at the wall and on again, then have Priya sign in');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the classroom PC, On your own: right until the power goes', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [id]: [first, second] });
  await page.goto(`./#ticket/${id}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'solo');
  const prompt = page.getByRole('textbox', { name: /Command/ });
  const type = async (computer: string, command: string) => {
    await page.getByLabel('Computer').selectOption(computer);
    await prompt.focus();
    await page.keyboard.type(command);
    await page.keyboard.press('Enter');
  };

  await press('What are you trying to get into, and what does it say?');
  await press('Start checking');
  await press('https://lms.centre.test');
  await expect(page.getByText('Your clock is behind')).toBeVisible();
  await look('clock-page');
  await type('Teaching PC, Room 12', 'get-date');
  await type('Teaching PC, Room 12', 'gsv w32time | fl *');
  await expect(
    page.getByText(/^In your notes now: The PC’s time service is set never to start/),
  ).toBeVisible();
  await look('console');
  await press(/^Agree on the time/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The PC’s clock is wrong, and nothing puts it right').check();
  await page.getByLabel('The PC thinks it’s January 2019').check();
  await page.getByLabel('The PC’s time service is set never to start').check();
  await press('Name the cause');
  await press(/Set the PC’s date and time by hand/);
  await press(/^Do it: Set the PC’s date and time by hand/);
  await press('Open the learning site on the PC');
  await press('Turn the PC off at the wall and on again, then have Priya sign in');
  await expect(page.getByRole('button', { name: /^Still fails: Turn the PC off/ })).toBeVisible();
  await look('not-yet');
  await press(/Turn the time service back on/);
  await press(/^Do it: Turn the time service back on/);
  await press('Watch Dana sign in on the PC');
  await press('Open the learning site on the PC');
  await press('Turn the PC off at the wall and on again, then have Priya sign in');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
