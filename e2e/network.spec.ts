import type { Page } from '@playwright/test';
import { after, tabTo, withMouse } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this works four of the calls on the Network screen.

const device = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
const type = async (page: Page, command: string) => {
  const line = page.getByRole('textbox', { name: /PS> Command$/ });
  await line.fill(command);
  await line.press('Enter');
};
const output = (page: Page) => page.getByRole('log');

test('every page of every device opens and is accessible', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await page.getByRole('link', { name: 'The network' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The network');
  await picture(page, 'network-list');
  await expectSound(page);
  await page.getByRole('link', { name: 'Look around' }).click();
  await picture(page, 'network-plan');

  for (const name of ['RM12-TEACH', 'sw01', 'rt01', 'fw01', 'dns01', 'lms01']) {
    await device(page, name);
    await expect(page.getByRole('heading', { level: 2, name })).toBeFocused();
    for (const each of await page.getByRole('tab').all()) {
      await each.click();
      await expect(each).toHaveAttribute('aria-selected', 'true');
      const what = (await each.textContent())?.toLowerCase().replaceAll(' ', '-');
      await picture(page, `network-${name}-${what}`);
      await expectSound(page);
    }
  }
});

test('a call from the light on the PC to the site opening again', async ({ page }) => {
  await page.goto('./#network/call-1');
  const press = withMouse(page);
  await device(page, 'RM12-TEACH');
  await tab(page, 'Command line');
  await type(page, 'ipconfig');
  await expect(output(page)).toContainText('Media disconnected');
  await tab(page, 'The back');
  await press(/^Network 12-03/);
  await expect(page.getByText('is plugged in, and the light is off.')).toBeVisible();
  await picture(page, 'network-cable');

  await press('Follow the cable to sw01');
  await expect(page.getByText('Hanging loose beside it: cable 12-03.')).toBeVisible();
  await press(/^3 Empty/);
  await press('Plug in the loose end of 12-03 (from RM12-TEACH)');
  await device(page, 'RM12-TEACH');
  await tab(page, 'Browser');
  await press('Open lms.centre.test');
  await expect(page.getByRole('heading', { name: /^The site opens again/ })).toBeFocused();
  await picture(page, 'network-closed');
  await expectSound(page);

  await page.getByRole('link', { name: 'All calls' }).last().click();
  const row = page.getByRole('listitem').filter({ hasText: 'there’s no internet' });
  await expect(row).toContainText('Done alone');
  await page.reload();
  await expect(row).toContainText('Done alone');
});

test('a hint is said, and counts as help', async ({ page }) => {
  await page.goto('./#network/call-2');
  const press = withMouse(page);
  await press('Get a hint');
  await expect(page.getByText('Compare the two.')).toBeVisible();
  await device(page, 'RM12-TEACH');
  await tab(page, 'Command line');
  await type(page, 'ping 10.20.0.10');
  await expect(output(page)).toContainText('Destination host unreachable.');
  await tab(page, 'Network settings');
  await page.getByLabel('Automatic (DHCP)').check();
  await press('Save');
  await tab(page, 'Browser');
  await press('Open lms.centre.test');
  await expect(page.getByRole('heading', { name: /^The site opens again/ })).toBeFocused();
  await page.goto('./#network');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'The PC next to mine is fine' }),
  ).toContainText('Done with help');
});

test('a change is seen where it’s made, and focus stays on the page', async ({ page }) => {
  await page.goto('./#network/look-around');
  const press = withMouse(page);
  await device(page, 'dns01');
  await tab(page, 'DNS records');
  await press('Change lms.centre.test');
  const editor = page.getByRole('group', { name: 'Change lms.centre.test' });
  await expect(editor).toBeFocused();
  await expect(editor).toBeInViewport({ ratio: 1 });

  await device(page, 'RM12-TEACH');
  await press(/^Network 12-03/);
  await press('Take the cable out');
  const says = page.getByRole('status').filter({ hasText: 'Done.' });
  await expect(says).toContainText('Took cable 12-03 out of RM12-TEACH');
  await expect(says).toBeFocused();
  await expect(says).toBeInViewport({ ratio: 1 });

  await device(page, 'rt01');
  await tab(page, 'Route table');
  await page.getByLabel('Network', { exact: true }).fill('10.9.0.0');
  await page.getByLabel('Prefix length').fill('abc');
  await page.getByLabel('Next hop').fill('10.20.255.2');
  await press('Add it');
  await expect(page.getByText('Not changed.')).toBeVisible();
  await press('Put everything back and start again');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('a call with the keyboard only', async ({ page }) => {
  await page.goto('./#network/call-3');
  await page.getByRole('heading', { level: 1 }).focus();
  const reach = (name: RegExp, role: 'button' | 'tab' | 'checkbox' | 'textbox' = 'button') => {
    const found = page.getByRole(role, { name }).first();
    return tabTo(page, () => found.evaluate((el) => el === document.activeElement));
  };
  await reach(/^sw01/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'sw01' })).toBeFocused();
  await reach(/^The front/, 'tab');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Ports and VLANs' })).toBeFocused();
  await reach(/^Change port 8/);
  await page.keyboard.press('Enter');
  await reach(/^12 /, 'checkbox');
  await page.keyboard.press('Space');
  await expect(page.getByText('Done. sw01, port 8: trunk carries VLANs 8 and 12')).toBeVisible();

  await page.getByRole('heading', { level: 1 }).focus();
  await reach(/^RM12-TEACH/);
  await page.keyboard.press('Enter');
  await reach(/^The back/, 'tab');
  await page.keyboard.press('ArrowRight');
  await reach(/PS> Command$/, 'textbox');
  await page.keyboard.type('ipconfig /renew');
  await page.keyboard.press('Enter');
  await expect(output(page)).toContainText('10.20.12.5');
});

/** Calls that have been solved, as the app saves them. */
const solved = (page: Page, ...ids: string[]) =>
  after(
    page,
    {},
    {
      network: Object.fromEntries(
        ids.map((id) => [id, { at: '2026-03-01T09:00:00.000Z', helped: false }]),
      ),
    },
  );

test('a fault that’s been found comes back somewhere else, and stays there', async ({ page }) => {
  await solved(page, 'call-8');
  await page.goto('./#network/call-8');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).not.toHaveText('The cable looks fine to me');
  const place = (await title.textContent()) ?? '';
  await page.reload();
  await expect(title).toHaveText(place);
});

test('another call waits for three faults, and the Notebook keeps what was found', async ({
  page,
}) => {
  await solved(page, 'call-1', 'call-2');
  await page.goto('./#network');
  await expect(page.getByText('It opens once you’ve found 3.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Take a call' })).toHaveCount(0);

  await page.goto('./#network/call-8');
  const press = withMouse(page);
  await device(page, 'RM12-01');
  await tab(page, 'Command line');
  await type(page, 'ipconfig');
  await device(page, 'sw01');
  await tab(page, 'Ports and VLANs');
  await press('Change port 4');
  await press('Turn it on');
  // The site opening where it always did proves nothing, and the app says so.
  await device(page, 'LT-DANA');
  await tab(page, 'Browser');
  await press('Open lms.centre.test');
  await expect(page.getByText('Not over yet.')).toBeInViewport({ ratio: 1 });
  await device(page, 'RM12-01');
  await tab(page, 'Browser');
  await press('Open lms.centre.test');
  await expect(page.getByRole('heading', { name: /^The site opens again/ })).toBeFocused();

  await page.getByRole('link', { name: 'Notebook' }).first().click();
  const found = page.getByRole('region', { name: 'Network' });
  await expect(found).toContainText('The cable looks fine to me');
  await picture(page, 'notebook-network');
  await expectSound(page);

  await page.goto('./#network');
  await page.getByRole('link', { name: 'Take a call' }).click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('The network');
  await expect(page.getByRole('button', { name: 'Get a hint' })).toBeVisible();
});
