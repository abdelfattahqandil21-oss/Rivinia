import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);

const sourceRoot = resolve('projects/env/schematics');
const packageRoot = resolve('dist/env');

const temporary = mkdtempSync(join(tmpdir(), 'rivinia-env-package-'));

function execute(script, args) {
  execFileSync(process.execPath, [script, ...args], { stdio: 'inherit' });
}

function copyJavaScript(directory, destination) {
  mkdirSync(destination, { recursive: true });

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const from = join(directory, entry.name);
    const to = join(destination, entry.name);

    if (entry.isDirectory()) {
      copyJavaScript(from, to);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      copyFileSync(from, to);
    }
  }
}

try {
  const compiler = join(dirname(require.resolve('typescript/package.json')), 'lib', 'tsc.js');

  execute(compiler, ['-p', join(sourceRoot, 'tsconfig.json'), '--outDir', temporary]);

  const cli = join(dirname(require.resolve('@angular/cli/package.json')), 'bin', 'ng.js');

  execute(cli, ['build', 'env']);

  const destination = join(packageRoot, 'schematics');

  copyJavaScript(temporary, destination);

  for (const name of ['package.json', 'collection.json']) {
    copyFileSync(join(sourceRoot, name), join(destination, name));
  }

  cpSync(join(sourceRoot, 'schemas'), join(destination, 'schemas'), { recursive: true });

  const manifestPath = join(packageRoot, 'package.json');

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.name, '@rivinia/env');
  assert.equal(manifest.schematics, undefined);

  manifest.schematics = './schematics/collection.json';

  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  execute(resolve('tooling/env/check-package.mjs'), []);

  console.log('ENV COMPLETE PACKAGE BUILD PASSED');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
