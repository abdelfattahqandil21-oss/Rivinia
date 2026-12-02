import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@rivinia\/table\/headless$/,
        replacement: `${root}/projects/table/src/headless/public-api.ts`,
      },
      {
        find: /^@rivinia\/table\/ui$/,
        replacement: `${root}/projects/table/src/ui/public-api.ts`,
      },
      {
        find: /^@rivinia\/table$/,
        replacement: `${root}/projects/table/src/public-api.ts`,
      },
      {
        find: /^@rivinia\/core$/,
        replacement: `${root}/dist/core`,
      },
    ],
  },
});
