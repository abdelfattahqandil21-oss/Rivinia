import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import baseline from './playwright.hydration.config';

export default defineConfig({
  ...baseline,
  testMatch: ['select-review.hydration.spec.ts', 'select-consumer-hardening.hydration.spec.ts'],
  outputDir: '../../test-results/select/select-hydration-hardening',
  reporter: [
    ['list'],
    [
      'html',
      {
        outputFolder: resolve(process.cwd(), 'playwright-report/select-hydration-hardening'),
        open: 'never',
      },
    ],
  ],
  projects: [
    { name: 'chromium-hydration', use: { browserName: 'chromium' } },
    { name: 'firefox-hydration', use: { browserName: 'firefox' } },
    { name: 'webkit-hydration', use: { browserName: 'webkit' } },
  ],
});
