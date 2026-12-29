import type { Page } from '@playwright/test';
import { after, noted, playing, say, writeUp } from './play';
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
  const press = playing(page, id);
  const look = looking(page, 'guided');

  await look('call');
  await press(/^Find the database/);
  await press('Look up the database’s name');
  await press('Working');
  await press(/^Reach the server/);
  await press('See if the database server replies');
  await press('Working');
  await press(/^Get through/);
  await press('Test the port from the web server');
  await press(/^Find someone listening/);
  await press('Run the same test on the database server itself');
  await look('both-ends');
  await press('Working');
  await press(/^Get through/);
  await press('Read the database server’s firewall rules');
  await look('rules');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('A firewall is stopping the web server from getting').check();
  await page.getByLabel('The same test passes on one server and fails from the other').check();
  await press('Name the cause');
  await press(/^Let the web server through/);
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
  const press = playing(page, id);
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
  const press = playing(page, id, 'keyboard');
  const look = looking(page, 'solo');
  const prompt = page.getByRole('textbox', { name: /Command/ });
  const type = async (computer: string, command: string) => {
    await page.getByLabel('Computer').selectOption(computer);
    await prompt.focus();
    await page.keyboard.type(command);
    await page.keyboard.press('Enter');
    await say(page, id, 'keyboard');
  };

  await press('Start checking');
  await type('Learning site server', 'tnc 10.20.4.40 -Port 1433');
  await type('Database server', 'tnc 10.20.4.40 -Port 1433');
  await expect(noted(page, /^Even on the database server/)).toBeVisible();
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

test('a typed fix that isn’t right yet says so', async ({ page }) => {
  await page.goto('./#ticket/login-error');
  const press = playing(page, 'login-error');
  const console = page.getByRole('textbox', { name: /Command$/ });
  const rule = async (from: string) => {
    await console.fill(
      `New-NetFirewallRule -DisplayName "SQL" -Direction Inbound -Protocol TCP -LocalPort 1433${from} -Action Allow`,
    );
    await page.keyboard.press('Enter');
  };
  await press('Start checking');
  await press(/^Get through/);
  await press('Test the port from the web server');
  await press('Read the database server’s firewall rules');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('A firewall is stopping the web server from getting').check();
  await page.getByLabel('From the web server, port 1433 doesn’t answer').check();
  await page.getByLabel('No firewall rule lets the web server in on port 1433').check();
  await press('Name the cause');

  // The right command, about the wrong computer.
  await page.getByLabel('Computer', { exact: true }).selectOption('Database server');
  await rule(' -RemoteAddress 10.20.4.40');
  await press('Sign in on Marcus’s laptop');
  await expect(page.getByText('something in it doesn’t fit')).toBeVisible();
  await press('Hint');
  await expect(page.getByText('Something in it isn’t right yet.')).toBeVisible();
  await press('Undo: Something you typed');

  // One that lets everybody in works, and can't stay.
  await rule('');
  await press('Sign in on Marcus’s laptop');
  await press('Sign in on Dana’s laptop');
  await press('Close the ticket');
  await expect(page.getByText('it can’t stay like this')).toBeVisible();
  await expect(page.getByText('Your rule has no -RemoteAddress')).toBeVisible();
  await press('Undo: Something you typed');
  await rule(' -RemoteAddress 10.20.4.32');
  await press('Sign in on Marcus’s laptop');
  await press('Sign in on Dana’s laptop');
  await press('Close the ticket');
  await expect(page.getByLabel('What was wrong?')).toBeVisible();
});
