import { defineConfig } from '@playwright/test';
import { createSharedConfig } from './playwright.shared';

export default defineConfig({
  ...createSharedConfig('select-diagnostic'),
  testMatch: '**/*.diagnostic.spec.ts',
  projects: [
    { name: 'chromium-diagnostic', use: { browserName: 'chromium' } },
    { name: 'firefox-diagnostic', use: { browserName: 'firefox' } },
    { name: 'webkit-diagnostic', use: { browserName: 'webkit' } },
  ],
});
