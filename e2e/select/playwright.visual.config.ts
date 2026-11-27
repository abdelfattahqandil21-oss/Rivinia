import { defineConfig } from '@playwright/test';
import { createSharedConfig } from './playwright.shared';

export default defineConfig({
  ...createSharedConfig('select-visual'),
  testMatch: '**/*.visual.spec.ts',
  projects: [{ name: 'chromium-visual', use: { browserName: 'chromium' } }],
});
