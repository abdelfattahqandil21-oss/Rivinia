import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

export default defineConfig({
  testDir: '.',
  testMatch: 'core-browser.spec.ts',
  outputDir: resolve(process.cwd(), 'test-results/core-hardening'),
  reporter: [
    ['list'],
    [
      'html',
      { outputFolder: resolve(process.cwd(), 'playwright-report/core-hardening'), open: 'never' },
    ],
  ],
  workers: 3,
  timeout: 30_000,
  use: {
    viewport: { width: 800, height: 600 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
