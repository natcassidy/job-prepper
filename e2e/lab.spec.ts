// SPOILERS: some of these name the fault they put in.
import type { Page } from '@playwright/test';
import { expect, expectSound, picture, test } from './test';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).first();
const state = (page: Page) => page.getByRole('banner').getByRole('status');

/** Opens the app, with one known thing broken if it's given. */
async function open(page: Page, fault?: string) {
  if (fault) {
    await page.addInitScript((id) => {
      if (localStorage.getItem('job-prepper-lab')) return;
      const saved = { version: 1, been: [id], fault: id };
      localStorage.setItem('job-prepper-lab', JSON.stringify(saved));
    }, fault);
  }
  await page.goto('./');
}

async function type(page: Page, ...lines: string[]) {
  const input = page.getByLabel(/^Type a command/);
  for (const line of lines) {
    await input.fill(line);
    await input.press('Enter');
  }
}

test.describe('the building', () => {
  test('starts with everything working, and every view holds up', async ({ page }) => {
    await open(page);
    await expect(state(page)).toHaveText('Everything works');
    await expectSound(page);
    await picture(page, 'building');
    for (const view of ['Room 12', 'Staff room', 'Rack', 'Diagram']) {
      await button(page, view).click();
      await expect(button(page, view)).toHaveAttribute('aria-pressed', 'true');
      await picture(page, view.toLowerCase().replace(' ', '-'));
    }
    await expectSound(page);
  });

  test('a cable comes out, goes in somewhere else, and goes back', async ({ page }) => {
    await open(page);
    await button(page, 'Rack').click();
    await button(page, 'Pull cable 12-03 out of sw01 Gi1/0/3').click();
    await expect(state(page)).toHaveText('Something is cut off');
    await expect(page.getByText(/^Cable 12-03 is in your hand\./)).toBeVisible();
    await page.mouse.move(700, 420); // over the router, which isn't for opening now
    await expect(page.getByText(/in your hand\. Click a free socket/)).toBeVisible();
    await picture(page, 'in-hand');
    await button(page, 'Plug it into sw01 Gi1/0/7').click();
    await expect(state(page)).toHaveText('Something is cut off'); // a spare port, which is off
    await button(page, 'Pull cable 12-03 out of sw01 Gi1/0/7').click();
    await button(page, 'Plug it into sw01 Gi1/0/3').click();
    await expect(state(page)).toHaveText('Everything works');
  });

  test('all of it works from the keyboard', async ({ page }) => {
    await open(page);
    await button(page, /^Pull cable Desk S-07 out of wall socket S-07/).press('Enter');
    await expect(state(page)).toHaveText('Something is cut off');
    // The focus is never lost: it stays at the socket, or goes to the end that hangs loose.
    await expect(button(page, 'Plug it into wall socket S-07')).toBeFocused();
    await expect(page.getByText(/in your hand\. Click a free socket/)).toBeVisible();
    await page.keyboard.press('Escape');
    const loose = button(page, 'Pick up the loose end of cable Desk S-07');
    await expect(loose).toBeFocused();
    await loose.press('Enter');
    await button(page, 'Plug it into wall socket S-07').press('Enter');
    await expect(state(page)).toHaveText('Everything works');
    await expect(button(page, /^Pull cable Desk S-07 out of wall socket S-07/)).toBeFocused();
    await button(page, /^Use RM12-TEACH/).press('Enter');
    await expect(page.getByLabel('Type a command on RM12-TEACH')).toBeFocused();
    // What it goes to next comes into view.
    await button(page, 'Rack').click();
    const socket = button(page, /^Pull cable Desk 12-03 out of wall socket/);
    await expect(socket).not.toBeInViewport();
    await socket.focus();
    await expect(socket).toBeInViewport();
  });

  test('letting go leaves the cable hanging, and it can be picked up again', async ({ page }) => {
    await open(page);
    await button(page, 'Pull cable SR-3 out of the network port of LMS01').click();
    await page.keyboard.press('Escape');
    await button(page, 'Pick up the loose end of cable SR-3').click();
    await button(page, 'Plug it into the network port of LMS01').click();
    await expect(state(page)).toHaveText('Everything works');
  });

  test('a plug can be dragged to another socket, and the picture can be dragged', async ({
    page,
  }) => {
    await open(page);
    await button(page, 'Rack').click();
    const middle = async (name: string) => {
      const box = await button(page, name).boundingBox();
      if (!box) throw new Error(`${name} isn’t in the picture`);
      return [box.x + box.width / 2, box.y + box.height / 2] as const;
    };
    const plug = 'Pull cable S-07 out of sw01 Gi1/0/13';
    const home = await middle(plug);
    await page.mouse.move(...home);
    await page.mouse.down();
    await page.mouse.move(home[0] + 20, home[1] - 40, { steps: 3 });
    await page.mouse.move(...(await middle('Plug it into sw01 Gi1/0/15')), { steps: 3 });
    await page.mouse.up();
    await expect(state(page)).toHaveText('Something is cut off');
    await expect(button(page, 'Pull cable S-07 out of sw01 Gi1/0/15')).toBeVisible();

    const view = page.getByRole('group', { name: /^The building/ });
    const before = await view.getAttribute('viewBox');
    const [x, y] = await middle('Open the console of rt01, the router');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 120, y, { steps: 4 });
    await page.mouse.up();
    expect(await view.getAttribute('viewBox')).not.toBe(before);
    await expect(page.getByLabel(/^Type a command/)).toBeHidden(); // it wasn't a click
    await expect(button(page, 'Rack')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a trackpad moves and zooms it, and a view puts it back', async ({ page }) => {
    await open(page);
    const picture = page.getByRole('group', { name: /^The building/ });
    const box = () => picture.getAttribute('viewBox');
    const start = await box();
    await page.mouse.move(700, 400);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -60);
    await page.keyboard.up('Control');
    await expect.poll(box).not.toBe(start);
    await button(page, 'Building').click();
    await expect.poll(box).toBe(start);
  });
});

test.describe('something broken', () => {
  test('is chosen by kind, survives a reload, and can be shown', async ({ page }) => {
    await open(page);
    await button(page, 'Break something').click();
    await expectSound(page);
    await button(page, 'Firewall').click();
    await expect(state(page)).toHaveText('One thing is broken');
    await expect(page.getByText(/^The learning site doesn’t open on/)).toBeVisible();
    await page.reload();
    await expect(state(page)).toHaveText('One thing is broken');
    await button(page, 'Show the answer').click();
    const answer = page.getByRole('region', { name: 'What was wrong' });
    await expect(answer.getByRole('heading', { name: 'What’s wrong' })).toBeVisible();
    await expect(state(page)).toHaveText('One thing is broken'); // it still is
    await expectSound(page);
    await button(page, 'Start over').click();
    await expect(answer).toBeHidden();
    await expect(state(page)).toHaveText('One thing is broken'); // the same one, from the start
    await button(page, 'Break something').click();
    await button(page, 'Nothing: make it all work').click();
    await expect(state(page)).toHaveText('Everything works');
  });

  test('is found and mended on the switch', async ({ page }) => {
    await open(page, 'trunk-room');
    await button(page, /^Use RM12-TEACH/).click();
    await type(page, 'ping 10.20.12.1');
    await expect(page.getByRole('log')).toContainText('Destination host unreachable');
    await button(page, /^Watch the packets|Watch the packets/).click();
    await expect(page.getByRole('heading', { name: /who has 10\.20\.12\.1/ })).toBeVisible();
    await button(page, /console of sw01/).click();
    await type(page, 'show interfaces trunk', 'en', 'conf t', 'int gi1/0/24');
    await type(page, 'switchport trunk allowed vlan add 12');
    await expect(state(page)).toHaveText('Fixed');
    await expect(page.getByRole('heading', { name: /^Fixed\./ })).toBeVisible();
    await picture(page, 'fixed');
    await expectSound(page);
    await button(page, 'Break something else').click();
    await expect(state(page)).toHaveText('One thing is broken');
  });

  test('is mended with a cable, after reading the answer', async ({ page }) => {
    await open(page, 'loose-patch');
    await button(page, 'Show the answer').click();
    await button(page, 'Close').click();
    await expect(page.getByRole('region', { name: 'What was wrong' })).toBeHidden();
    await expect(button(page, 'Show the answer')).toBeFocused(); // it can be read again
    await button(page, /^Pick up the loose end/).click();
    await button(page, 'Plug it into patch panel 12-05').click();
    await expect(state(page)).toHaveText('Fixed');
    await expect(page.getByRole('heading', { name: /^Fixed\./ })).toBeVisible();
  });
});

test.describe('the screens', () => {
  test('a console helps, finishes words and remembers them', async ({ page }) => {
    await open(page);
    await button(page, /console of rt01/).click();
    const input = page.getByLabel('Type a command on rt01');
    const log = page.getByRole('log');
    await input.fill('sh');
    await input.press('Tab');
    await expect(input).toHaveValue('show ');
    await input.press('?');
    await expect(log).toContainText('arp');
    await expect(input).toHaveValue('show ');
    await type(page, 'show ip route');
    await expect(log).toContainText('10.20.4.0/24 [1/0] via 10.20.255.2');
    await input.press('ArrowUp');
    await expect(input).toHaveValue('show ip route');
    await expectSound(page);
    await picture(page, 'console');
  });

  test('every column of a table fits on the console', async ({ page }) => {
    await open(page);
    await button(page, /console of sw01/).click();
    await type(page, 'show interfaces status');
    for (const width of [1440, 1280, 1100]) {
      await page.setViewportSize({ width, height: 850 });
      const over = await page
        .getByRole('log')
        .evaluate(({ parentElement: it }) => (it ? it.scrollWidth - it.clientWidth : -1));
      expect(over, `${width} wide`).toBe(0);
    }
  });

  test('windows open, come to the front with one click, move and close', async ({ page }) => {
    await open(page);
    await button(page, /^Use RM12-TEACH/).click();
    await button(page, 'Load it again').click(); // it's behind the command line
    await expect(button(page, /Watch the packets/)).toBeVisible();
    const browser = page.getByRole('region', { name: 'Browser' });
    await expect(browser).toHaveAttribute('data-front', '');

    const before = await browser.boundingBox();
    await browser.getByRole('heading', { name: 'Browser' }).hover();
    await page.mouse.down();
    await page.mouse.move(1000, 300, { steps: 4 });
    await page.mouse.up();
    expect((await browser.boundingBox())?.y).not.toBe(before?.y);

    await button(page, 'Maximize Browser').click();
    const area = await page.getByRole('region', { name: 'Browser' }).boundingBox();
    expect(area?.width).toBeGreaterThan((before?.width ?? 0) * 1.2);
    await button(page, 'Restore Browser').click();
    await button(page, 'Close Browser').click();
    await expect(browser).toBeHidden();
    await page.getByRole('toolbar', { name: 'Taskbar' }).getByText('Browser').click();
    await expect(browser).toBeVisible();
    await expectSound(page);
  });

  test('settings that are typed in take effect, on the screen in the room as well', async ({
    page,
  }) => {
    await open(page);
    await button(page, /^Use RM12-01/).click();
    await button(page, 'Network').click();
    await button(page, 'Properties: IPv4').click();
    await page.getByLabel('Use the following IP address:').check();
    await page.getByLabel('IP address:', { exact: true }).fill('10.20.12.200');
    await page.getByLabel('Subnet mask:').fill('255.255.255.0');
    await page.getByLabel('Default gateway:').fill('10.20.12.9'); // nothing has it
    await page.getByLabel('Preferred DNS server:').fill('10.20.0.10');
    await picture(page, 'ipv4');
    await button(page, 'OK').click();
    await expect(state(page)).toHaveText('Something is cut off');
    await page.getByLabel('Obtain an IP address automatically').check();
    await button(page, 'OK').click();
    await expect(state(page)).toHaveText('Everything works');
  });

  test('the server’s consoles and the firewall’s page hold up', async ({ page }) => {
    await open(page);
    await button(page, /^Use DNS01/).click();
    for (const app of ['DNS', 'DHCP']) {
      await page.getByRole('toolbar', { name: 'Taskbar' }).getByText(app, { exact: true }).click();
      await expect(page.getByRole('region', { name: app })).toBeVisible();
      await expectSound(page);
      await picture(page, app.toLowerCase());
    }
    await button(page, /web page of fw01/).click();
    for (const part of ['Routes', 'Interfaces', 'Log', 'Rules']) {
      await button(page, part).click();
      await expect(page.getByRole('heading', { name: part })).toBeVisible();
    }
    await page.setViewportSize({ width: 1100, height: 850 });
    await expect(button(page, 'Move Ping down')).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 1440, height: 850 });
    await expectSound(page);
    await page.getByLabel('Rule Learning site').uncheck();
    await expect(state(page)).toHaveText('Something is cut off');
    await picture(page, 'firewall');
  });

  test('packets can be watched, one step at a time', async ({ page }) => {
    await open(page);
    await button(page, /^Use LT-DANA/).click();
    await type(page, 'ping 10.20.4.32');
    await button(page, /Watch the packets/).click();
    const replay = page.getByRole('region', { name: 'Watch the last packets' });
    await expect(replay.getByRole('heading')).toHaveText('LT-DANA to rt01');
    const tall = (await replay.boundingBox())?.height;
    await expect(replay).toContainText('8, on the trunk');
    await button(page, 'Next').click();
    await expect(replay.getByRole('heading')).toHaveText('rt01 to fw01');
    await expect(replay).toContainText('127');
    expect((await replay.boundingBox())?.height).toBe(tall); // or the building would jump
    await expectSound(page);
    await picture(page, 'packet');
    // Pulling a cable ends it, and the picture stays where it was.
    const view = page.getByRole('group', { name: /^The building/ });
    const before = await view.getAttribute('viewBox');
    await button(page, 'Pull cable UP-1 out of rt01 Gi0/0').click();
    await expect(replay.getByRole('heading')).toBeHidden();
    expect(await view.getAttribute('viewBox')).toBe(before);
  });

  test('a packet that’s stopped is drawn where it was stopped', async ({ page }) => {
    await open(page);
    await button(page, /web page of fw01/).click();
    await page.getByLabel('Rule Ping').uncheck();
    await button(page, 'Building').click();
    await button(page, /^Use RM12-TEACH/).click();
    await type(page, 'ping 10.20.4.32');
    await button(page, /Watch the packets/).click();
    await button(page, 'Next').click();
    await button(page, 'Next').click();
    await expect(page.getByRole('heading', { name: 'It stops at fw01' })).toBeVisible();
    await picture(page, 'stopped');
    await button(page, 'Stop watching').click();
    await expect(button(page, /Watch the packets/)).toBeVisible();
  });

  test('PowerShell finishes words, and wraps what doesn’t fit', async ({ page }) => {
    await open(page);
    await button(page, /^Use RM12-TEACH/).click();
    const input = page.getByLabel('Type a command on RM12-TEACH');
    await input.fill('test');
    await input.press('Tab');
    await expect(input).toHaveValue('Test-NetConnection');
    await input.pressSequentially(' 10.20.4.32 -p');
    await input.press('Tab');
    await expect(input).toHaveValue('Test-NetConnection 10.20.4.32 -Port');
    await expect(input).toBeFocused();
    await input.fill('help');
    await input.press('Enter');
    const over = await page
      .getByRole('log')
      .evaluate(({ parentElement: it }) => (it ? it.scrollWidth - it.clientWidth : -1));
    expect(over).toBe(0);
    await picture(page, 'powershell');
  });
});

test('packets move by themselves when motion is welcome', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL: baseURL ?? '',
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  await open(page);
  await button(page, /^Use RM12-TEACH/).click();
  await type(page, 'ping 10.20.12.20');
  await button(page, /Watch the packets/).click();
  await expect(page.getByText('2 of 2')).toBeVisible({ timeout: 12_000 });
  await context.close();
});

test('progress from the first version of the app stays where it is', async ({ page }) => {
  const old = '{"version":3,"anything":true}';
  await page.addInitScript((value) => localStorage.setItem('job-prepper', value), old);
  await open(page);
  await button(page, 'Break something').click();
  await button(page, 'Anything').click();
  await expect(state(page)).toHaveText('One thing is broken');
  expect(await page.evaluate(() => localStorage.getItem('job-prepper'))).toBe(old);
});
