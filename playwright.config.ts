import { defineConfig, devices } from '@playwright/test';

// Set CHROMIUM_PATH to use an installed Chromium instead of Playwright's own.
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  expect: { timeout: 30_000 },
  use: {
    ...devices['Pixel 7'],
    trace: 'retain-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
});
