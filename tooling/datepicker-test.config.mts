import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@rivinia\/datepicker$/,
        replacement: fileURLToPath(
          new URL('../projects/datepicker/src/public-api.ts', import.meta.url),
        ),
      },
    ],
  },
  test: { include: ['unit-tests/datepicker/*.spec.ts'], environment: 'node' },
});
