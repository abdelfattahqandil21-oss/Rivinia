import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const entries = ['', '/headless', '/ui'];
export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@rivinia\/core$/,
        replacement: fileURLToPath(
          new URL('../dist/core/fesm2022/rivinia-core.mjs', import.meta.url),
        ),
      },
      ...entries.map((entry) => ({
        find: new RegExp(`^@rivinia/toast${entry}$`),
        replacement: fileURLToPath(
          new URL(
            `../projects/toast/src${entry === '' ? '' : entry}/public-api.ts`,
            import.meta.url,
          ),
        ),
      })),
    ],
  },
  test: {
    include: ['unit-tests/toast/*.spec.ts'],
    environment: 'node',
  },
});
