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
        find: new RegExp(`^@rivinia/table${entry}$`),
        replacement: fileURLToPath(
          new URL(
            `../dist/table/fesm2022/rivinia-table${entry.replace('/', '-')}.mjs`,
            import.meta.url,
          ),
        ),
      })),
    ],
  },
  test: {
    include: ['unit-tests/table/*.spec.ts'],
    environment: 'node',
  },
});
