import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the fifth ticket.

const id = 'account-keeps-locking';
const [first, second] = ['open-session', 'saved-password'];

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `locked-${round}-${name}`);
  await expectSound(page);
};

test('the locked account, Guided: the log names a PC', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'guided');

  await press('Has anything changed since last week?');
  await press('What were you doing when it locked?');
  await look('ask');
  await press('Go to “In the domain”');
  await press('Look at Priya’s account');
  await press('Working');
  await press('Find the last two lockouts in the domain controller’s log');
  await look('log');
  await press('Go to “On other computers”');
  await press('See who’s signed in on PC 3 in Room 12');
  await look('session');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('She’s still signed in on another PC').check();
  await page.getByLabel('The lockouts came from RM12-PC03').check();
  await page.getByLabel(/since Friday$/).check();
  await press('Name the cause');
  await press(/^Do it: Sign Priya out/);
  await press('Have Priya open the shared folders on her laptop');
  await look('still-locked');
  await press(/^Do it: Unlock her account/);
  await press('Have Priya open the shared folders on her laptop');
  await press('Wait an hour, and look at her account again');
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the locked account, With hints: unlocking alone doesn’t last', async ({ page }) => {
  await after(page, { [id]: [first] });
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'hints');

  await press('What were you doing when it locked?');
  await press('Start checking');
  await press(/^In the domain/);
  await press('Find the last two lockouts in the domain controller’s log');
  await press(/^On other computers/);
  await press('See who’s signed in on PC 3 in Room 12');
  await press(/^On her laptop/);
  await press('List the passwords saved on her laptop');
  await press('Open Credential Manager on her laptop');
  await look('saved');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Her laptop has an old password saved for the shared folders').check();
  await page.getByLabel(/^The lockouts came from her own laptop/).check();
  await page.getByLabel('The password saved on her laptop is from before Monday').check();
  await press('Name the cause');
  await press(/Unlock her account/);
  await press(/^Do it: Unlock her account/);
  await press('Wait an hour, and look at her account again');
  await expect(page.getByRole('button', { name: /^Still fails: Wait an hour/ })).toBeVisible();
  await look('not-yet');
  await press(/Remove the password saved on her laptop/);
  await press(/^Do it: Remove the password saved/);
  await press(/Have Priya open the shared folders on her laptop$/);
  await press(/Wait an hour, and look at her account again$/);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the locked account, On your own: the log names a go-between', async ({ page }) => {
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

  await press('What were you doing when it locked?');
  await press('Start checking');
  await type('Domain controller', 'get-winevent -filterhashtable @{logname="security"; id=4740}');
  await expect(page.getByText(/^PowerShell cuts off what doesn’t fit/)).toBeVisible();
  await type(
    'Domain controller',
    'get-winevent -filterhashtable @{logname="security"; id=4740} | fl',
  );
  await expect(page.getByText('In your notes now: The lockouts came from MAIL01.')).toBeVisible();
  await look('console');
  await page.getByLabel('Computer').selectOption('Mail server');
  await press('Its web log, phones only');
  await look('phones');
  await page.getByLabel('Computer').selectOption('Priya’s laptop');
  await press('Mail on her phone');
  await press(/^On her phone/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Her phone still has her old password').check();
  await page.getByLabel('The lockouts came from MAIL01').check();
  await page.getByLabel(/^Her phone has had no new mail/).check();
  await press('Name the cause');
  await press(/Have her type the new password on her phone/);
  await press(/^Do it: Have her type the new password/);
  await press(/Unlock her account/);
  await press(/^Do it: Unlock her account/);
  await press(/Have Priya open the shared folders on her laptop$/);
  await press(/Wait an hour, and look at her account again$/);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
