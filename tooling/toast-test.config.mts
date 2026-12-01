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
            `../dist/toast/fesm2022/rivinia-toast${entry.replace('/', '-')}.mjs`,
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
