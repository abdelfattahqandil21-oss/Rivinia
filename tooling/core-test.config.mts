import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['unit-tests/core/**/*.spec.ts'],
    environment: 'jsdom',
    setupFiles: ['tooling/angular-test.setup.mts'],
  },
});
