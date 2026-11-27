import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const root = new URL('../dist/select/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const aliases = Object.entries(manifest.exports)
  .filter(([entry]) => entry !== './package.json')
  .map(([entry, target]) => ({
    find: new RegExp(`^@rivinia/select${entry === '.' ? '' : entry.slice(1)}$`),
    replacement: fileURLToPath(new URL((target as { default: string }).default, root)),
  }));
aliases.push({
  find: /^@rivinia\/core$/,
  replacement: fileURLToPath(new URL('../dist/core/fesm2022/rivinia-core.mjs', import.meta.url)),
});
export default defineConfig({
  resolve: { tsconfigPaths: true, alias: aliases },
  test: {
    include: ['unit-tests/select/**/*.spec.ts'],
    environment: 'jsdom',
    setupFiles: ['tooling/angular-test.setup.mts'],
  },
});
