import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Angular templates and signal input metadata come from the partial library builds.
  resolve: {
    alias: {
      '../../projects/i18n/src/ui/public-api': fileURLToPath(
        new URL('../dist/i18n/fesm2022/rivinia-i18n-ui.mjs', import.meta.url),
      ),
      '../../projects/theme/src/toggle/public-api': fileURLToPath(
        new URL('../dist/theme/fesm2022/rivinia-theme-toggle.mjs', import.meta.url),
      ),
    },
  },
  test: {
    include: ['unit-tests/{http,i18n,theme}/**/*.spec.ts'],
    environment: 'jsdom',
    setupFiles: ['tooling/angular-test.setup.mts'],
  },
});
