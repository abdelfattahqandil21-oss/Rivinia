import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './specs',
  outputDir: '../../test-results/select/select-hydration',
  testMatch: 'select-review.hydration.spec.ts',
  use: { baseURL: 'http://127.0.0.1:4174' },
  webServer: {
    cwd: process.cwd(),
    timeout: 15_000,
    command:
      'python3 -m http.server 4174 --bind 127.0.0.1 --directory dist/e2e/select-consumer-hydration/browser',
    url: 'http://127.0.0.1:4174/select-review/',
  },
});
