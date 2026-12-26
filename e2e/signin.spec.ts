import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the fifth and sixth tickets.

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `signin-${round}-${name}`);
  await expectSound(page);
};

const typing = (page: Page) => async (computer: string, command: string) => {
  await page.getByLabel('Computer').selectOption(computer);
  await page.getByRole('textbox', { name: /Command/ }).focus();
  await page.keyboard.type(command);
  await page.keyboard.press('Enter');
};

const pc = 'pc-wont-let-me-in';
const pcGoals = [
  'Dana signs in on the Room 12 teaching PC',
  'Priya signs in on it too',
  'The learning site opens on it',
];

test('the classroom PC, Guided: the screen says what’s refusing', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${pc}`);
  const press = withMouse(page);
  const look = looking(page, 'pc-guided');

  await press('What does the screen say, word for word?');
  await press('Can you sign in on a different PC?');
  await look('ask');
  await press('Go to “Know who Dana is”');
  await press('Working');
  await press('Go to “Reach the network”');
  await press('Look at the PC’s network cable');
  await look('cable');
  await press('Working');
  await press(/^Find the domain/);
  await press('Ask the PC to find a domain controller');
  await press('Working');
  await press(/^Be trusted by it/);
  await press('Read the PC’s System log');
  await look('log');
  await press('Test whether the domain trusts this PC');
  await press('Open the change list');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The domain doesn’t recognize this PC any more').check();
  await page.getByLabel('The PC and the domain don’t agree on the PC’s own').check();
  await press('Name the cause');
  await look('fixes');
  await press(/^Do it: Repair the trust/);
  for (const goal of pcGoals) await press(goal);
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the classroom PC, With hints: a new password doesn’t get her in', async ({ page }) => {
  await after(page, { [pc]: ['trust-lost'] });
  await page.goto(`./#ticket/${pc}`);
  const press = withMouse(page);
  const look = looking(page, 'pc-hints');

  await press('Has anyone else tried this one?');
  await press('Start checking');
  await press(/^Know who Dana is/);
  await press('Have Priya try the teaching PC');
  await expect(page.locator('main')).toContainText('Signed in');
  await press(/^Reach the network/);
  await press('Open the learning site on it');
  await look('offline');
  await press('Look at the PC’s network cable');
  await press('Open the list of sockets');
  await look('sockets');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The PC is plugged into a network socket').check();
  await page.getByLabel('Nothing is connected at the other end of 12-07').check();
  await press('Name the cause');
  // Priya got in before anything was changed. That isn't news here.
  await expect(page.getByLabel('Result')).toBeHidden();
  await press(/Repair the trust between this PC/);
  await press(/^Do it: Repair the trust between this PC/);
  await expect(page.getByText('Done, and it changed nothing')).toBeVisible();
  // The reason it failed has to be readable without scrolling sideways.
  const reason = page
    .getByLabel('Result')
    .getByText(/could not be contacted/)
    .last();
  const cutOff = await reason.evaluate((line) => {
    const box = line.closest('pre') as HTMLElement;
    return line.getBoundingClientRect().right - box.getBoundingClientRect().right;
  });
  expect(cutOff).toBeLessThanOrEqual(0);
  await look('no-change');
  await press(/Give Dana a new password/);
  await press(/^Do it: Give Dana a new password/);
  await press(pcGoals[0] ?? '');
  await expect(page.getByText('it hasn’t heard about the new password')).toBeVisible();
  await look('not-yet');
  await press(/Move the PC’s network cable/);
  await press(/^Do it: Move the PC’s network cable/);
  for (const goal of pcGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the classroom PC, On your own: typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [pc]: ['trust-lost', 'dead-socket'] });
  await page.goto(`./#ticket/${pc}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'pc-solo');
  const type = typing(page);

  await press('What does the screen say, word for word?');
  await press('Start checking');
  await type('Room 12 teaching PC', 'Test-ComputerSecureChannel -Verbose');
  await type('Room 12 teaching PC', 'nltest /dsgetdc:');
  await type('Domain controller', 'Get-ADComputer rm12-teach | select DistinguishedName');
  await expect(page.getByRole('log')).toContainText('OU=Exam PCs');
  await look('console');
  await page.getByLabel('Computer').selectOption('Room 12 teaching PC');
  await press('Local Security Policy');
  await look('rules');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The PC still has the rules for an exam').check();
  await page.getByLabel('This PC lets only administrators and exam candidates').check();
  await page.getByLabel('The domain files this PC with the exam PCs').check();
  await press('Name the cause');
  await press(/Move the PC back to Teaching PCs/);
  await press(/^Do it: Move the PC back to Teaching PCs/);
  for (const goal of pcGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});

const account = 'account-keeps-locking';
const accountGoals = [
  'See whether her account is still open, half an hour later',
  'Priya signs in on her laptop',
];

test('the locked account, Guided: unlocking isn’t enough', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${account}`);
  const press = withMouse(page);
  const look = looking(page, 'lock-guided');

  await press('Have you changed your password lately?');
  await press('What are you doing when it locks?');
  await look('ask');
  await press('Go to “Nobody else is trying”');
  await press('Read the domain controller’s Security log');
  // On a phone the log sits inside the chain, which draws a circle beside each of its own steps.
  const line = page.getByRole('listitem').filter({ hasText: /^2026-10-12/ });
  expect(await line.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none');
  await look('log');
  await press('Go to “So does every other PC”');
  await press('See who’s signed in on the Room 12 PC');
  await look('sessions');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('She’s still signed in on another PC').check();
  await page.getByLabel('The Room 12 PC is still using the password').check();
  await press('Name the cause');
  await press(/Unlock her account/);
  await press(/^Do it: Unlock her account/);
  await press(accountGoals[0] ?? '');
  await expect(page.getByText('It stayed open for eleven minutes.')).toBeVisible();
  await look('not-yet');
  await press(/Sign her out of the Room 12 PC/);
  await press(/^Do it: Sign her out of the Room 12 PC/);
  for (const goal of accountGoals) await press(goal);
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the locked account, With hints: a password the laptop kept', async ({ page }) => {
  await after(page, { [account]: ['left-signed-in'] });
  await page.goto(`./#ticket/${account}`);
  const press = withMouse(page);
  const look = looking(page, 'lock-hints');

  await press('Start checking');
  await press(/^Nobody else is trying/);
  await press('Read the domain controller’s Security log');
  await press(/^Her laptop has the right password/);
  await press('Open the saved passwords on her laptop');
  await look('saved');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Her laptop has an old password saved').check();
  await page.getByLabel('Her laptop keeps sending a password from January').check();
  await press('Name the cause');
  await press(/Delete the password saved on her laptop/);
  await press(/^Do it: Delete the password saved on her laptop/);
  for (const goal of accountGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the locked account, On your own: typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [account]: ['left-signed-in', 'saved-old'] });
  await page.goto(`./#ticket/${account}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'lock-solo');
  const type = typing(page);

  await press('Do you get your mail on a phone?');
  await press('Start checking');
  await type('Domain controller', 'Search-ADAccount -LockedOut | ft Name, LockedOut');
  await type(
    'Domain controller',
    "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740} -MaxEvents 2 | fl TimeCreated, Message",
  );
  await expect(page.getByRole('log')).toContainText('MAIL01');
  await look('console');
  await type('Room 12 teaching PC', 'quser');
  await page.getByLabel('Computer').selectOption('Mail server');
  await press('The mail server’s own log');
  await look('mail');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('A phone is still checking her mail').check();
  await page.getByLabel('An older phone keeps sending an old password').check();
  await press('Name the cause');
  await press(/Take her mail off any phone/);
  await press(/^Do it: Take her mail off any phone/);
  for (const goal of accountGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
