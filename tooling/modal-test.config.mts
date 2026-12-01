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
        find: new RegExp(`^@rivinia/modal${entry}$`),
        replacement: fileURLToPath(
          new URL(
            `../dist/modal/fesm2022/rivinia-modal${entry.replace('/', '-')}.mjs`,
            import.meta.url,
          ),
        ),
      })),
    ],
  },
  test: {
    include: ['unit-tests/modal/*.spec.ts'],
    environment: 'node',
  },
});
