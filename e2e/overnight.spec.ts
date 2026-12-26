import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the eighth, ninth and tenth tickets.

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `overnight-${round}-${name}`);
  await expectSound(page);
};

const typing = (page: Page) => async (computer: string, command: string) => {
  await page.getByLabel('Computer').selectOption(computer);
  await page.getByRole('textbox', { name: /Command/ }).focus();
  await page.keyboard.type(command);
  await page.keyboard.press('Enter');
};

const app = 'app-died-overnight';
const appGoals = [
  'Have Marcus open Attendance',
  'Open Attendance on the test server',
  'See that nothing on the live server is waiting for a restart',
];

test('the app, Guided: two servers that differ by one update', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${app}`);
  const press = withMouse(page);
  const look = looking(page, 'app-guided');

  await press('When did it last work?');
  await press('What makes you think it’s the updates?');
  await press('Go to “The server is on”');
  await press('Open Attendance on Marcus’s laptop');
  await press('See if the live server replies');
  await press('Working');
  await press(/^Its updates are finished/);
  await press('Open the patch list');
  await look('patch-list');
  await press('See whether Windows is waiting for a restart');
  await press('Working');
  await press(/^The app starts/);
  await press('Read the live server’s Application log');
  await look('log');
  await press('Broken');
  await press(/^It answers/);
  await press('Open the test server’s Attendance');
  await press('Name the cause');
  await page.getByLabel('Last night’s update makes the app crash').check();
  await page.getByLabel('The app has crashed at every start').check();
  await page.getByLabel('The server without the update is fine').check();
  await press('Name the cause');
  // A restart that comes too early has to be done again, and the app says so.
  await press(/Agree on a time with Marcus/);
  await press(/^Do it: Agree on a time/);
  await press(appGoals[0] ?? '');
  await expect(page.getByText('the app has crashed again')).toBeVisible();
  await press(/^Do it: Take off KB5990117/);
  await look('removed');
  await press(appGoals[2] ?? '');
  await press(/^Do it again: Agree on a time/);
  for (const goal of appGoals) await press(goal);
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the app, With hints: what’s still waiting', async ({ page }) => {
  await after(page, { [app]: ['update-breaks-it'] });
  await page.goto(`./#ticket/${app}`);
  const press = withMouse(page);
  const look = looking(page, 'app-hints');

  await press('Start checking');
  await press(/^The app starts/);
  await press('Read the live server’s Application log');
  await press(/^Its updates are finished/);
  await press('List the updates on the live server');
  await look('updates');
  await press('See whether Windows is waiting for a restart');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('An update is only partly in').check();
  await page.getByLabel('Windows on the live server is waiting').check();
  await page.getByLabel('At four the app checked').check();
  await press('Name the cause');
  await press(/Start the app again/);
  await press(/^Do it: Start the app again/);
  await press(appGoals[0] ?? '');
  await expect(page.getByText('Windows is still waiting')).toBeVisible();
  await look('not-yet');
  await press(/Agree on a time with Marcus/);
  await press(/^Do it: Agree on a time/);
  for (const goal of appGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the app, On your own: typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [app]: ['update-breaks-it', 'half-updated'] });
  await page.goto(`./#ticket/${app}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'app-solo');
  const type = typing(page);

  await press('When did it last work?');
  await press('Start checking');
  await type('Live server', 'Get-WinEvent System -MaxEvents 2 | fl TimeCreated, Message');
  await expect(page.getByRole('log')).toContainText('The password for this account has expired.');
  await press('Services: the app’s own service');
  await look('service');
  await type(
    'Domain controller',
    'Get-ADUser svc-attendance -Properties PasswordExpired | fl PasswordExpired',
  );
  await look('console');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The password of the app’s own account has expired').check();
  await page.getByLabel('Windows wouldn’t sign the app in at four').check();
  await press('Name the cause');
  await press(/Give the app’s account a new password/);
  await press(/^Do it: Give the app’s account a new password/);
  for (const goal of appGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});

const uploads = 'uploads-fail';
const uploadGoals = [
  'Have Dana hand in a test file for Welding',
  'Have Priya hand one in for First Aid',
  'See that tonight’s backup can get to its storage',
];

test('the hand-in, Guided: what’s using the space', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${uploads}`);
  const press = withMouse(page);
  const look = looking(page, 'uploads-guided');

  await press('Is it every course, or only yours?');
  await press('What does the screen say, word for word?');
  await press('How big are the files?');
  await press('Go to “The file reaches the server”');
  await press('Read the site’s own log');
  await press('Working');
  await press(/^It isn’t too big for the site/);
  await press('See the largest file the site accepts');
  await press('Working');
  await press(/^The course’s folder has room/);
  await press('See the limits on the course folders');
  await look('limits');
  await press('Working');
  await press(/^The drive has room/);
  await press('See how much room is left on the drive');
  await press('See what’s using the drive');
  await look('sizes');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Years of web server logs have filled the drive').check();
  await page.getByLabel('The drive has no room left').check();
  await page.getByLabel('The web server’s old logs take up').check();
  await press('Name the cause');
  await press(/^Do it: Move the old logs to nas01/);
  await look('moved');
  for (const goal of uploadGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the hand-in, With hints: one course and not the other', async ({ page }) => {
  await after(page, { [uploads]: ['old-logs'] });
  await page.goto(`./#ticket/${uploads}`);
  const press = withMouse(page);
  const look = looking(page, 'uploads-hints');

  await press('Is it every course, or only yours?');
  await press('Start checking');
  await press(/^The file reaches the server/);
  await press('Have Dana hand in a test file for First Aid');
  await press(/^The course’s folder has room/);
  await press('See the limits on the course folders');
  await look('limits');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('One course’s folder has reached the limit').check();
  await page.getByLabel('Welding’s folder has reached its limit').check();
  await press('Name the cause');
  await press(/Move the old logs to nas01/);
  await press(/^Do it: Move the old logs to nas01/);
  await press(uploadGoals[0] ?? '');
  await expect(page.getByText('It’s one folder that’s full')).toBeVisible();
  await look('not-yet');
  await press(/Raise the Welding folder’s limit/);
  await press(/^Do it: Raise the Welding folder’s limit/);
  for (const goal of uploadGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the hand-in, On your own: typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [uploads]: ['old-logs', 'course-limit'] });
  await page.goto(`./#ticket/${uploads}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'uploads-solo');
  const type = typing(page);

  await press('Is it every course, or only yours?');
  await press('Start checking');
  await type('Learning site server', 'Get-Volume');
  await press('File Explorer: what’s using the space');
  await look('sizes');
  await press('The backup job’s own log');
  await type('Learning site server', 'Test-Path \\\\nas01\\backups');
  await look('console');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The nightly backup is filling this drive').check();
  await page.getByLabel('Backups take up').check();
  await page.getByLabel('The backup has been kept on this server').check();
  await page.getByLabel('The backup storage, nas01, doesn’t answer').check();
  await press('Name the cause');
  await press(/Switch the backup storage back on/);
  await press(/^Do it: Switch the backup storage back on/);
  await press(/Move the backups on this drive to nas01/);
  await press(/^Do it: Move the backups on this drive/);
  for (const goal of uploadGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});

const folder = 'missing-folder';
const folderGoals = [
  'Have Priya open the folder',
  'Search the shared drive for it again',
  'See that there’s a backup tonight',
];

test('the folder, Guided: back by way of a separate folder', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${folder}`);
  const press = withMouse(page);
  const look = looking(page, 'folder-guided');

  await press('When did you last see it?');
  await press('Has anyone changed anything in it lately?');
  await press('Go to “The shared drive opens”');
  await press('Open the shared drive on Priya’s laptop');
  await look('share');
  await press('Working');
  await press(/^The folder is somewhere on it/);
  await press('Search the whole shared drive for it');
  await press('Broken');
  await press(/^There’s a copy to go back to/);
  await press('See which snapshots have the folder');
  await look('snapshots');
  await press('Working');
  await press('Name the cause');
  await page.getByLabel('It was deleted, and a snapshot').check();
  await page.getByLabel('The folder isn’t anywhere on the shared drive').check();
  await page.getByLabel('The snapshot from seven this morning has it').check();
  await press('Name the cause');
  await press(/^Do it: Copy it out of the newest snapshot/);
  await look('restored');
  await press(/^Do it: Look inside the copy/);
  for (const goal of folderGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the folder, With hints: a second copy isn’t the answer', async ({ page }) => {
  await after(page, { [folder]: ['deleted-today'] });
  await page.goto(`./#ticket/${folder}`);
  const press = withMouse(page);
  const look = looking(page, 'folder-hints');

  await press('Start checking');
  await press(/^The folder is somewhere on it/);
  await press('Search the whole shared drive for it');
  await look('found');
  await press('Working');
  await press(/^It’s where it belongs/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Nobody deleted it').check();
  await page.getByLabel('It’s inside the Fire Safety folder').check();
  await press('Name the cause');
  await press(/Copy it out of the newest snapshot/);
  await press(/^Do it: Copy it out of the newest snapshot/);
  await press(/Look inside the copy/);
  await press(/^Do it: Look inside the copy/);
  await press(folderGoals[1] ?? '');
  await expect(page.getByText('There are two of it on the shared drive now')).toBeVisible();
  await look('two');
  await press('Close the ticket');
  await expect(page.getByText('One of your changes can’t stay.')).toBeVisible();
  await press(/^Undo: Look inside the copy/);
  await press(/Move it back to where it belongs/);
  await press(/^Do it: Move it back to where it belongs/);
  for (const goal of folderGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the folder, On your own: typed, with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [folder]: ['deleted-today', 'moved'] });
  await page.goto(`./#ticket/${folder}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'folder-solo');
  const type = typing(page);

  await press('Has anyone changed anything in it lately?');
  await press('Start checking');
  await type('File server', 'dir D:\\Courses -Recurse -Filter "First Aid"');
  await press('Folder properties, Previous Versions');
  await press('The backups that are kept');
  await look('backups');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('It was deleted before the oldest snapshot').check();
  await page.getByLabel('The folder isn’t anywhere on the shared drive').check();
  await page.getByLabel('None of the snapshots has it').check();
  await page.getByLabel('The newest backup is nine days old').check();
  await press('Name the cause');
  await press(/Copy it out of the newest backup/);
  await press(/^Do it: Copy it out of the newest backup/);
  await type('File server', 'robocopy "D:\\Restored\\First Aid" "D:\\Courses\\First Aid" /E');
  await type('File server', 'Enable-ScheduledTask -TaskName "Nightly backup"');
  await press(folderGoals[0] ?? '');
  await expect(page.getByText('That’s an old Scenarios.docx.')).toBeVisible();
  await look('surprised');
  await press(/Tell Priya how old the copy is/);
  await press(/^Do it: Tell Priya how old the copy is/);
  for (const goal of folderGoals) await press(goal);
  await look('works');
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
