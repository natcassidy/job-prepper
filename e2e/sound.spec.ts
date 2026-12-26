import type { Page } from '@playwright/test';
import { after, withKeyboard, withMouse, writeUp } from './play';
import { expect, expectSound, picture, test } from './test';

// SPOILERS: this plays the two tickets about sound, all three rounds of each.

const looking = (page: Page, round: string) => async (name: string) => {
  await picture(page, `sound-${round}-${name}`);
  await expectSound(page);
};

const mic = 'silent-mic';
const micGoals = [
  'Ask the students if they can hear Marcus',
  'Ask the back row if they hear him through the speakers',
];

test('the silent mic, Guided: one question clears half the chain', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${mic}`);
  const press = withMouse(page);
  const look = looking(page, 'mic-guided');

  await press('Can the people in the room hear you through the speakers?');
  await press('Is it all of the students, or one or two?');
  await press(/^Go to “/);
  await look('chain');
  await press(/^The receiver hears it/);
  await press('Working');
  await press(/^The laptop gets it/);
  await press(/^Watch the laptop’s sound settings while Marcus talks/);
  await expect(page.getByLabel('Class clock')).toContainText('Class starts in 9½ minutes.');
  await look('levels');
  await press('Working');
  await press(/^The call uses it/);
  await press(/^Open the call’s sound settings/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The call is listening to a different microphone').check();
  await page.getByLabel('The call is listening to a headset').check();
  await press('Name the cause');
  await press(/^Do it: Set the call’s microphone to Room 12/);
  await look('fixed');
  for (const goal of micGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the silent mic, With hints: class first, cause after', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [mic]: ['wrong-mic'] });
  await page.goto(`./#ticket/${mic}`);
  const press = withMouse(page);
  const look = looking(page, 'mic-hints');

  await press('Get the class going');
  await look('ways');
  await press(/^Hand Marcus the spare mic, and take it back/);
  await expect(page.getByLabel('Class clock')).toContainText('The class can start');
  await look('going');
  await press(/^The mixer passes it on/);
  await press(/^Read the mixer’s levels while Marcus talks/);
  await look('mixer');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The mixer isn’t sending his mic to the laptop').check();
  await page.getByLabel('The mixer gets his voice, and TO LAPTOP is at 0 for his mic').check();
  await press('Name the cause');
  await press(/Leave the call on the laptop’s own mic/);
  await press(/^Do it: Leave the call on the laptop’s own mic/);
  await press(micGoals[0] ?? '');
  await expect(page.getByText('from the laptop’s own mic, across the room')).toBeVisible();
  await look('not-yet');
  await press(/Leave the call on the laptop’s own mic/);
  await press(/^Undo: /);
  await press(/Turn his mic up in the mixer/);
  await press(/^Do it: Turn his mic up/);
  for (const goal of micGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the silent mic, On your own: with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [mic]: ['wrong-mic', 'send-down'] });
  await page.goto(`./#ticket/${mic}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'mic-solo');

  await press('Can the people in the room hear you through the speakers?');
  await press('Start checking');
  await look('room');
  await press(/^Mic receiver/);
  await press(/^Watch it while someone talks/);
  await press(/^Clip-on mic/);
  await press(/^Look at its light and its switch/);
  await press(/^Hold its power button/);
  await look('found');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The mic’s battery is flat').check();
  await page.getByLabel('The mic blinks red, and goes dark again').check();
  await press('Name the cause');
  await press(/Put fresh batteries in his mic/);
  await press(/^Do it: Put fresh batteries in his mic/);
  for (const goal of micGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});

const echo = 'echo';
const echoGoals = [
  'Ask the students to talk, and what they hear',
  'Ask the back row if they can hear the students',
];

test('the echo, Guided: it isn’t at their end', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`./#ticket/${echo}`);
  const press = withMouse(page);
  const look = looking(page, 'echo-guided');

  await press('Is it all of them, or one or two?');
  await press('Do you hear an echo of yourself?');
  await press(/^Go to “/);
  await press(/^Have the students stay muted unless they’re talking/);
  await expect(page.getByLabel('Class clock')).toContainText('The class can start');
  await look('hold');
  await press('Working');
  await press(/^The call isn’t sent back to itself/);
  await press(/^Mute the room’s mics, and have a student talk/);
  await look('muted');
  await press('Working');
  await press(/^Only the room’s speakers play the call/);
  await press(/^Walk to the back/);
  await look('back');
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('Another laptop in the room is playing the call').check();
  await page.getByLabel('Marcus’s laptop is in the call too, with its sound on').check();
  await press('Name the cause');
  await press(/^Do it: Have every other laptop/);
  for (const goal of echoGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the echo, With hints: turning it down only makes it quieter', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [echo]: ['second-laptop'] });
  await page.goto(`./#ticket/${echo}`);
  const press = withMouse(page);
  const look = looking(page, 'echo-hints');

  await press('How do you sound to them?');
  await press('Start checking');
  await press(/^The call listens to the room’s own mics/);
  await press(/^Open the call’s sound settings/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The call is listening to the laptop’s own mic').check();
  await page.getByLabel('The call listens to the laptop’s own mic, and plays').check();
  await press('Name the cause');
  await press(/Turn the students down in the room’s speakers/);
  await press(/^Do it: Turn the students down/);
  await press(echoGoals[0] ?? '');
  await expect(page.getByText('Less of it gets into the laptop’s mic, and that’s all.')).toBeVisible();
  await look('quieter');
  await press(/Turn the students down in the room’s speakers/);
  await press(/^Undo: /);
  await press(/Set the call’s microphone to Room 12/);
  await press(/^Do it: Set the call’s microphone to Room 12/);
  for (const goal of echoGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await look('review');
});

test('the echo, On your own: with the keyboard only', async ({ page }) => {
  test.setTimeout(60_000);
  await after(page, { [echo]: ['second-laptop', 'laptop-mic'] });
  await page.goto(`./#ticket/${echo}`);
  await page.getByRole('heading', { level: 1 }).focus();
  const press = withKeyboard(page);
  const look = looking(page, 'echo-solo');

  await press('Has anything been different today?');
  await press('Start checking');
  await press(/^Mixer/);
  await press(/^Mute the mics, have a student talk, then unmute/);
  await look('muted');
  await press(/^The call isn’t sent back to itself/);
  await press('Broken');
  await press('Name the cause');
  await page.getByLabel('The mixer is sending the call back into the call').check();
  await page.getByLabel('With every mic muted, the TO LAPTOP meter still moves').check();
  await press('Name the cause');
  await press(/Turn the call down to 0 in the mixer/);
  await press(/^Do it: Turn the call down to 0/);
  for (const goal of echoGoals) await press(goal);
  await press('Close the ticket');
  await writeUp(page);
  await expect(page.getByText('Done alone.')).toBeVisible();
  await look('review');
});
