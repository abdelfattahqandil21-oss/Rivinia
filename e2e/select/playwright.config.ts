import { defineConfig } from '@playwright/test';
import { createSharedConfig } from './playwright.shared';

export default defineConfig({
  ...createSharedConfig('select-acceptance'),
  testMatch: '**/*.acceptance.spec.ts',
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
