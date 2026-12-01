import { defineConfig } from '@playwright/test';
export default defineConfig({
  testMatch: '*.spec.ts',
  outputDir: '../../test-results/modal',
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  use: { baseURL: 'http://127.0.0.1:4184', trace: 'retain-on-failure' },
  webServer: {
    cwd: process.cwd(),
    command:
      'python3 -m http.server 4184 --bind 127.0.0.1 --directory dist/e2e/modal-consumer/out/browser',
    url: 'http://127.0.0.1:4184',
  },
});
