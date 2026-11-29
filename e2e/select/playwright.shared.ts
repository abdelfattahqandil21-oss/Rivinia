import { resolve } from 'node:path';
import type { PlaywrightTestConfig } from '@playwright/test';

const root = process.cwd();
const baseURL = 'http://127.0.0.1:4173';

export function createSharedConfig(reportName: string): PlaywrightTestConfig {
  return {
    testDir: resolve(root, 'e2e/select/specs'),
    timeout: 30_000,
    expect: {
      timeout: 7_500,
    },
    fullyParallel: true,
    forbidOnly: Boolean(process.env['CI']),
    retries: process.env['CI'] ? 1 : 0,
    outputDir: resolve(root, 'test-results/select', reportName),
    reporter: [
      ['list'],
      ['html', { outputFolder: resolve(root, 'playwright-report', reportName), open: 'never' }],
      [
        resolve(root, 'e2e/select/text-reporter.mjs'),
        { file: resolve(root, 'test-results', `${reportName}.txt`) },
      ],
    ],
    use: {
      baseURL,
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
      video: 'retain-on-failure',
    },
    webServer: {
      command:
        'pnpm exec ng serve select-consumer-e2e --configuration development --host 127.0.0.1 --port 4173',
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  };
}
