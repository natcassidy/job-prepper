import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Claude Code's cloud machines come with a browser that Playwright's own lookup misses.
// Everywhere else this file doesn't exist, and Playwright uses the browser it installed.
const cloudBrowser = '/opt/pw-browsers/chromium';

const port = 4317;
// The app is only ever used in a browser window on a Mac, so there's no phone here.
const viewport = { width: 1440, height: 850 };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: '100%', // each test is one quiet page, so there's room for one on every core
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${port}/`,
    actionTimeout: 5_000, // so a missing button fails at once, not when the whole test runs out
    trace: 'retain-on-failure',
    launchOptions: existsSync(cloudBrowser) ? { executablePath: cloudBrowser } : {},
  },
  projects: [
    { name: 'light', use: { viewport, colorScheme: 'light' } },
    { name: 'dark', use: { viewport, colorScheme: 'dark' } },
  ],
  webServer: {
    reuseExistingServer: !process.env.CI,
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}/`,
  },
});
