import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { SchematicTestRunner } from '@angular-devkit/schematics/testing';
import { HostTree } from '@angular-devkit/schematics';
const cli = fileURLToPath(new URL('../../projects/i18n/rivinia-i18n-keys.mjs', import.meta.url));
const collection = fileURLToPath(
  new URL('../../projects/i18n/i18n-collection.json', import.meta.url),
);
function fixture(run) {
  const cwd = mkdtempSync(join(tmpdir(), 'rv-i18n-'));
  const exec = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  try {
    run(cwd, exec);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
test('keys match runtime lookup including numeric leaves and dotted precedence', () =>
  fixture((cwd, exec) => {
    writeFileSync(
      join(cwd, 'en.json'),
      JSON.stringify({
        a: { b: 'nested', c: 3 },
        'a.b': 'flat',
        'a.c': {},
        numeric: 7,
        enabled: true,
      }),
    );
    assert.equal(exec('--source', 'en.json', '--out', 'keys.d.ts').status, 0);
    const output = readFileSync(join(cwd, 'keys.d.ts'), 'utf8');
    assert.match(output, /"a.b"/);
    assert.doesNotMatch(output, /"a.c"/);
    assert.match(output, /"numeric"/);
    assert.match(output, /"enabled"/);
    assert.equal(exec('--source', 'en.json', '--out', 'keys.d.ts', '--check').status, 0);
  }));
test('parity checks nested ICU branches and extra parameters', () =>
  fixture((cwd, exec) => {
    mkdirSync(join(cwd, 'dict'));
    writeFileSync(
      join(cwd, 'dict/en.json'),
      JSON.stringify({ a: '{n, plural, one {{name}} other {#}}' }),
    );
    writeFileSync(
      join(cwd, 'dict/ar.json'),
      JSON.stringify({ a: '{n, plural, one {{otherName}} other {#}}' }),
    );
    const result = exec('--parity', '--dir', 'dict', '--base', 'en');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /name/);
    assert.match(result.stderr, /otherName/);
  }));
test('invalid dictionary and hand-written output are rejected without overwriting', () =>
  fixture((cwd, exec) => {
    writeFileSync(join(cwd, 'en.json'), '{"constructor":"bad"}');
    assert.equal(exec('--source', 'en.json', '--out', 'keys.d.ts').status, 1);
    writeFileSync(join(cwd, 'en.json'), '{"ok":true}');
    writeFileSync(join(cwd, 'keys.d.ts'), '// hand-written');
    assert.equal(exec('--source', 'en.json', '--out', 'keys.d.ts').status, 1);
    assert.equal(readFileSync(join(cwd, 'keys.d.ts'), 'utf8'), '// hand-written');
  }));
test('init preserves dictionaries and uses explicit default', () =>
  fixture((cwd, exec) => {
    mkdirSync(join(cwd, 'dict'));
    writeFileSync(join(cwd, 'dict/ar.json'), '{"kept":"yes"}');
    const args = [
      'init',
      '--languages',
      'ar,en',
      '--default',
      'en',
      '--dir',
      'dict',
      '--out',
      'languages.ts',
    ];
    assert.equal(exec(...args).status, 0);
    assert.equal(exec(...args).status, 0);
    assert.equal(readFileSync(join(cwd, 'dict/ar.json'), 'utf8'), '{"kept":"yes"}');
    assert.match(readFileSync(join(cwd, 'languages.ts'), 'utf8'), /defaultLanguage: 'en'/);
  }));
function workspace() {
  const tree = new HostTree();
  const app = (root) => ({
    projectType: 'application',
    root,
    sourceRoot: `${root}/src`,
    architect: { build: { options: { assets: [{ glob: '**/*', input: `${root}/public` }] } } },
  });
  tree.create(
    '/angular.json',
    JSON.stringify({ projects: { a: app('apps/a'), b: app('apps/b') } }),
  );
  for (const name of ['a', 'b'])
    tree.create(
      `/apps/${name}/src/app/app.config.ts`,
      "import type { ApplicationConfig } from '@angular/core';\nexport const appConfig: ApplicationConfig = { providers: [] };\n",
    );
  return tree;
}
test('schematic selects explicit app, preserves dictionary and is idempotent', async () => {
  const runner = new SchematicTestRunner('i18n', collection);
  const tree = workspace();
  tree.create('/apps/b/public/i18n/ar.json', '{"keep":"yes"}');
  const opts = { project: 'b', languages: ['ar', 'en'], defaultLanguage: 'en' };
  const first = await runner.runSchematic('ng-add', opts, tree);
  const second = await runner.runSchematic('ng-add', opts, first);
  const config = '/apps/b/src/app/app.config.ts';
  assert.equal(first.readText(config), second.readText(config));
  assert.match(second.readText(config), /provideRiviniaI18n\(/);
  assert.equal(second.readText('/apps/b/public/i18n/ar.json'), '{"keep":"yes"}');
  assert.doesNotMatch(second.readText('/apps/a/src/app/app.config.ts'), /provideRiviniaI18n/);
});
test('schematic rejects ambiguous project and unsupported config before edit', async () => {
  const runner = new SchematicTestRunner('i18n', collection);
  const tree = workspace();
  await assert.rejects(runner.runSchematic('ng-add', { languages: ['ar'] }, tree));
  tree.overwrite(
    '/apps/a/src/app/app.config.ts',
    'export const appConfig = { providers: makeProviders() };',
  );
  await assert.rejects(runner.runSchematic('ng-add', { project: 'a', languages: ['ar'] }, tree));
  assert.equal(tree.exists('/apps/a/public/i18n/ar.json'), false);
});
