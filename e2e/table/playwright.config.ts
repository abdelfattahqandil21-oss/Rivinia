import { defineConfig } from '@playwright/test';

export default defineConfig({
  testMatch: '*.spec.ts',
  outputDir: '../../test-results/table',
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    {
      name: 'firefox',
      testMatch: [
        'table.spec.ts',
        'enterprise.spec.ts',
        'layout-prototype.spec.ts',
        'controlled.spec.ts',
      ],
      use: { browserName: 'firefox' },
    },
    {
      name: 'webkit',
      testMatch: [
        'table.spec.ts',
        'enterprise.spec.ts',
        'layout-prototype.spec.ts',
        'controlled.spec.ts',
      ],
      use: { browserName: 'webkit' },
    },
  ],
  use: { baseURL: 'http://127.0.0.1:4182', trace: 'retain-on-failure' },
  webServer: {
    cwd: process.cwd(),
    command:
      'python3 -m http.server 4182 --bind 127.0.0.1 --directory dist/e2e/table-consumer/hydration/browser',
    url: 'http://127.0.0.1:4182',
  },
});
