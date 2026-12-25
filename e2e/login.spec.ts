import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the fourth ticket.

const id = 'login-error';
const [first, second] = ['port-blocked', 'service-off'];

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `login-${round}-${name}`);
  await expectSound(page);
};

test('the database, Guided: the same test from both ends', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'guided');

  await press('Is it only you, or other people too?');
  await press('What still works?');
  await press('What does the screen say?');
  await look('ask');
  await press('Go to “Find the database”');
  await press('Look up the database’s name');
  await press('Working');
  await press('Go to “Reach the server”');
  await press('See if the database server replies');
  await press('Working');
  await press('Go to “Get through”');
  await press('Test the port from the web server');
  await press('Go to “Find someone listening”');
  await press('Run the same test on the database server itself');
  await look('both-ends');
  await press('Working');
  await press('Go to “Get through”');
  await press('Read the database server’s firewall rules');
  await look('rules');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('A firewall is stopping the web server from getting').check();
  await page.getByLabel('The same test passes on one server and fails from the other').check();
  await press('Name the cause');
  await press(/^Do it: Let the web server through/);
  await look('fix');
  await press('Sign in on Marcus’s laptop');
  await press('Sign in on Dana’s laptop');
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the database, With hints: starting it isn’t enough', async ({ page }) => {
  await after(page, { [id]: [first] });
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'hints');

  await press('Start checking');
  await press(/^Get through/);
  await press('Test the port from the web server');
  await press(/^Find someone listening/);
  await press('Run the same test on the database server itself');
  await press('Check the database service');
  await expect(page.locator('main')).toContainText('Disabled');
  await look('service');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The database service isn’t running').check();
  await page.getByLabel('The database service is stopped').check();
  await press('Name the cause');
  await press(/Set the database back to port 1433/);
  await press(/^Do it: Set the database back to port 1433/);
  await press('Sign in on Marcus’s laptop');
  await expect(page.getByText('Something is keeping the service from starting')).toBeVisible();
  await look('not-yet');
  await press(/Set the database service to start by itself/);
  await press(/^Do it: Set the database service to start by itself/);
  await press('Sign in on Marcus’s laptop');
  await press('Sign in on Dana’s laptop');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the database, On your own: typed, with the keyboard only', async ({ page }) => {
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

  await press('When did it last work?');
  await press('Start checking');
  await type('Learning site server', 'tnc 10.20.4.40 -Port 1433');
  await type('Database server', 'tnc 10.20.4.40 -Port 1433');
  await expect(page.getByText(/^In your notes now: Even on the database server/)).toBeVisible();
  await type('Database server', 'gsv');
  await type(
    'Database server',
    'Get-WinEvent -LogName Application -MaxEvents 3 | fl TimeCreated, Message',
  );
  await expect(page.getByRole('log')).toContainText('14330');
  await look('console');
  await press('Windows Defender Firewall');
  await look('firewall');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The database is listening on a different port').check();
  await page.getByLabel('The database is listening on port 14330').check();
  await press('Name the cause');
  await press(/Set the database back to port 1433/);
  await press(/^Do it: Set the database back to port 1433/);
  await press('Sign in on Marcus’s laptop');
  await press('Sign in on Dana’s laptop');
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
