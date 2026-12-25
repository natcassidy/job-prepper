import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Claude Code's cloud machines come with a browser that Playwright's own lookup misses.
// Everywhere else this file doesn't exist, and Playwright uses the browser it installed.
const cloudBrowser = '/opt/pw-browsers/chromium';

const port = 4317;
// A subfolder, because that's how GitHub Pages would serve the app.
const base = '/job-prepper/';

const wide = { width: 1280, height: 800 };
const narrow = { width: 390, height: 844 };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${port}${base}`,
    actionTimeout: 5_000, // so a missing button fails at once, not when the whole test runs out
    trace: 'retain-on-failure',
    launchOptions: existsSync(cloudBrowser) ? { executablePath: cloudBrowser } : {},
  },
  projects: [
    { name: 'wide-light', use: { viewport: wide, colorScheme: 'light' } },
    { name: 'wide-dark', use: { viewport: wide, colorScheme: 'dark' } },
    { name: 'narrow-light', use: { viewport: narrow, colorScheme: 'light', hasTouch: true } },
    { name: 'narrow-dark', use: { viewport: narrow, colorScheme: 'dark', hasTouch: true } },
  ],
  webServer: {
    reuseExistingServer: !process.env.CI,
    command: `npm run build && npx vite preview --base ${base} --port ${port} --strictPort`,
    url: `http://localhost:${port}${base}`,
  },
});
