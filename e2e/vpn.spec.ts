import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the second ticket.

const VPN = 'vpn.centre.test';
const [first, second, third] = ['expired', 'untrusted-issuer', 'wrong-name'];

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `vpn-${round}-${name}`);
  await expectSound(page);
};

test('Guided: the whole round', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('./#ticket/cant-connect-from-home');
  const press = withMouse(page);
  const look = looking(page, 'guided');

  await press('Is it only you, or other people working from home too?');
  await press('When did it last connect?');
  await press('What does it say when it fails?');
  await look('ask');
  await press('Go to “Get online”');
  await press('Open a different site');
  await press('Working');
  await press('Go to “Find the VPN server”');
  await press('Look up the VPN server’s name');
  await press('Working');
  await press('Go to “Reach it”');
  await press('Test port 443 on the VPN server');
  await press('Working');
  await press('Go to “Trust it”');
  await press('Read the event log');
  await look('log');
  await press('Open the certificate the server shows');
  await expect(page.getByRole('row', { name: /^Dates/ })).toContainText('to 2026-03-09');
  await expect(page.getByRole('row', { name: /^Dates/ })).toContainText('Today is 2026-03-10');
  await expect(page.getByRole('row', { name: /^Issuer/ })).toContainText('It’s on the list');
  await look('certificate');
  await press('Broken');
  await press('Name the cause');

  await page.getByLabel('The VPN server’s certificate has expired').check();
  await page.getByLabel('The server’s certificate ran out yesterday').check();
  await press('Name the cause');
  await press(/Put in a new certificate/);
  await look('fix');
  await press(`Do it: Put in a new certificate made out to ${VPN}`);
  await press('Connect the VPN on Elena’s laptop');
  await press('Open the learning site on her laptop');
  await press('Connect the VPN on Marcus’s laptop');
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('With hints: a fix that looks right, then the one that is', async ({ page }) => {
  await after(page, { 'cant-connect-from-home': [first] });
  await page.goto('./#ticket/cant-connect-from-home');
  const press = withMouse(page);

  await press('Is it only you, or other people working from home too?');
  await press('Is anything different about your laptop?');
  await press('Start checking');
  await press(/^Trust it/);
  await press('Try to connect, and read what it says');
  await press('See which issuers the laptop trusts');
  await expect(page.getByRole('log').or(page.locator('main'))).not.toContainText('CN=Centre CA');
  await press('Open the certificate the server shows');
  await expect(page.getByRole('row', { name: /^Issuer/ })).toContainText('It isn’t on the list');
  await looking(page, 'hints')('certificate');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Elena’s laptop doesn’t trust the certificate’s issuer').check();
  await page.getByLabel('The laptop doesn’t trust whoever issued the certificate').check();
  await press('Name the cause');
  await press(/personal trusted list/);
  await press('Do it: Add the centre’s issuer to Elena’s personal trusted list');
  await press('Connect the VPN on Elena’s laptop');
  await expect(page.getByRole('region', { name: 'Result' })).toContainText(
    'so it reads the computer’s list',
  );
  await press('Hint');
  await press('A clearer hint');
  await expect(page.getByText('It has to put this right')).toBeVisible();
  await looking(page, 'hints')('not-yet');
  await press(/to the laptop’s trusted list/);
  await press('Do it: Add the centre’s issuer to the laptop’s trusted list');
  await press('Connect the VPN on Elena’s laptop');
  await press('Open the learning site on her laptop');
  await press('Connect the VPN on Marcus’s laptop');
  await press('Close the ticket');
  await expect(page.getByLabel('What was wrong?')).toBeVisible();
});

test('On your own: typed, then the exercise that goes with it', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { 'cant-connect-from-home': [first, second] });
  await page.goto('./#ticket/cant-connect-from-home');
  const press = withMouse(page);
  const console = page.getByRole('textbox', { name: /PS> Command$/ });
  const type = async (command: string) => {
    await console.fill(command);
    await page.keyboard.press('Enter');
  };

  await press('Is it only you, or other people working from home too?');
  await press('Is anything different about your laptop?');
  await page.keyboard.press('/');
  await expect(console).toBeFocused();
  await type(`tnc ${VPN} -Port 443`);
  await type('Get-WinEvent -ProviderName RasClient -MaxEvents 1');
  await expect(page.getByRole('log')).toContainText('PowerShell cuts off what doesn’t fit.');
  await expect(page.getByRole('log')).not.toContainText('-2146762481');
  await type('Get-WinEvent -ProviderName RasClient -MaxEvents 1 | fl');
  await expect(page.getByRole('log')).toContainText('-2146762481');
  await press('Change list');
  await press(`The certificate that ${VPN} shows`);
  await expect(page.getByRole('row', { name: /^Name/ })).toContainText('vpn01.centre.test');
  await looking(page, 'solo')('certificate');
  await press(/^Trust it/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The VPN server’s certificate is made out to a different name').check();
  await page.getByLabel(/^The certificate is made out to vpn01/).check();
  await press('Name the cause');
  await press(/Put in a new certificate/);
  await press(`Do it: Put in a new certificate made out to ${VPN}`);
  await press('Connect the VPN on Elena’s laptop');
  await press('Open the learning site on her laptop');
  await press('Connect the VPN on Marcus’s laptop');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('There’s an exercise to go with this ticket')).toBeVisible();
  await press('Finish');
  await looking(page, 'solo')('today');
  await page.getByRole('link', { name: 'Make a certificate fail each test' }).click();
  await expect(page.getByText('Nobody has run this on a real machine yet.')).toBeVisible();
  await looking(page, 'solo')('lab');
});

test('A lab keeps its answers back until the ticket is done, and copies its commands', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await after(page, { 'site-wont-open': ['old-record'], 'cant-connect-from-home': [first, third] });
  await page.goto('./#lab/site-wont-open');
  await expect(page.getByText('you haven’t played all of its rounds yet')).toBeVisible();
  await expect(page.getByText('Set it up')).toBeHidden();
  await picture(page, 'lab-early');
  const press = withKeyboard(page);
  await press('Show it anyway');
  await press('Copy Resolve-DnsName lms.centre.test');
  await expect(page.getByText('Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'Resolve-DnsName lms.centre.test',
  );
  await picture(page, 'lab');
  await expectSound(page);
});
