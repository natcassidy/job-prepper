import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the seventh ticket.

const id = 'site-not-safe';
const [first, second] = ['short-name', 'old-certificate'];

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `warning-${round}-${name}`);
  await expectSound(page);
};

test('the warning, Guided: the code names the test', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'guided');

  await press('Please don’t go past the warning yet. Have you already?');
  await press('How do you get to the site?');
  await look('ask');
  await press('Go to “Get to the server”');
  await press('Open the link in the welcome email');
  await expect(page.getByText('NET::ERR_CERT_COMMON_NAME_INVALID')).toBeVisible();
  await look('warning');
  await press('Working');
  await press('Go to “Come from someone trusted”');
  await press('Open the certificate the site shows');
  await look('certificate');
  await press('Working');
  await press('Go to “Have nothing missing in between”');
  await press('Working');
  await press('Go to “Have the right name”');
  await press('Broken');
  await press('Type the site’s full address instead');
  await press('Name the cause');
  await page.getByLabel('The link uses a name that isn’t on the site’s certificate').check();
  await page.getByLabel('The same laptop trusts the site by its full name').check();
  await press('Name the cause');
  await press(/^Do it: Put the site’s full address in the welcome email/);
  await look('fix');
  await press('Open the link on Marcus’s laptop');
  await press('Open the link on Elena’s own laptop');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the warning, With hints: another new one doesn’t help', async ({ page }) => {
  await after(page, { [id]: [first] });
  await page.goto(`./#ticket/${id}`);
  const press = withMouse(page);
  const look = looking(page, 'hints');

  await press('Start checking');
  await press(/^Get to the server/);
  await press('Open the link in the welcome email');
  await expect(page.getByText('expired in the last day')).toBeVisible();
  await look('warning');
  await press(/^Be in date/);
  await press('List the certificates on the web server');
  await look('two');
  await press('See which certificate the site is set to use');
  await look('hash');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The site is still using its old certificate').check();
  await page.getByLabel('The site is set to use the certificate that ran out').check();
  await page.getByLabel('The web server has a certificate for the site that’s in date').check();
  await press('Name the cause');
  await press(/Get another new certificate/);
  await press(/^Do it: Get another new certificate/);
  await press('Open the link on Marcus’s laptop');
  await expect(page.getByText('Now there are two new certificates')).toBeVisible();
  await look('not-yet');
  await press(/Set the site to use the newest certificate/);
  await press(/^Do it: Set the site to use the newest certificate/);
  await press('Open the link on Marcus’s laptop');
  await press('Open the link on Elena’s own laptop');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the warning, On your own: fine on one laptop, with the keyboard only', async ({ page }) => {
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

  await press('Is it only you, or other people too?');
  await press('Start checking');
  await press('The welcome email’s link');
  await expect(page.getByText('NET::ERR_CERT_AUTHORITY_INVALID')).toBeVisible();
  await look('warning');
  await press('The certificate the site shows');
  await expect(page.getByText('The issuer of this certificate could not be found')).toBeVisible();
  await look('certificate');
  await type('Marcus’s own laptop', 'gci Cert:\\LocalMachine\\Root | ft Subject');
  await type('Dana’s laptop', 'gci Cert:\\LocalMachine\\CA | fl Subject, Issuer');
  await type('Learning site server', 'gci Cert:\\LocalMachine\\CA');
  await expect(
    page.getByText(/^In your notes now: The web server doesn’t have Centre Issuing CA/),
  ).toBeVisible();
  await look('console');
  await press(/^Have nothing missing in between/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The server doesn’t send the certificate that links').check();
  await page.getByLabel('The web server doesn’t have Centre Issuing CA’s certificate').check();
  await press('Name the cause');
  await press(/Put the in-between certificate on Marcus’s laptop/);
  await press(/^Do it: Put the in-between certificate on Marcus’s laptop/);
  await press('Open the link on Marcus’s laptop');
  await press('Open the link on Elena’s own laptop');
  await expect(
    page.getByRole('button', { name: 'Still fails: Open the link on Elena’s own laptop' }),
  ).toBeVisible();
  await look('one-of-two');
  await press(/Put the in-between certificate on the web server/);
  await press(/^Do it: Put the in-between certificate on the web server/);
  await press('Open the link on Marcus’s laptop');
  await press('Open the link on Elena’s own laptop');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
