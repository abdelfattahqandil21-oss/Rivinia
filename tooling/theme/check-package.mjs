import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = resolve(process.argv[2] ?? 'dist/theme');
const manifest = JSON.parse(readFileSync(resolve(base, 'package.json'), 'utf8'));
const root = manifest.exports['.'];
assert.equal(manifest.name, '@rivinia/theme');
assert.equal(manifest.version, '2.0.0-alpha.2');
assert.equal(root.style, './theme.css', 'Root stylesheet condition is load-bearing');
assert.ok(
  Object.keys(root).indexOf('style') < Object.keys(root).indexOf('default'),
  'style must precede default',
);
function verify(value) {
  if (typeof value === 'string') {
    assert.ok(value.startsWith('./'), `Nonlocal export: ${value}`);
    const path = resolve(base, value);
    const rel = relative(base, path);
    assert.ok(rel && !rel.startsWith('..') && !isAbsolute(rel));
    assert.ok(existsSync(path), `Missing export: ${value}`);
  } else {
    assert.ok(value && typeof value === 'object');
    for (const child of Object.values(value)) verify(child);
  }
}
verify(manifest.exports);
for (const name of ['theme.css', 'gold.css']) {
  assert.equal(manifest.exports[`./${name}`], `./${name}`);
  assert.deepEqual(
    readFileSync(resolve(base, name)),
    readFileSync(resolve('projects/theme', name)),
    `${name} artifact differs`,
  );
}
assert.ok(Array.isArray(manifest.sideEffects) && manifest.sideEffects.includes('**/*.css'));
assert.ok(
  !Object.keys(manifest.dependencies ?? {}).some(
    (name) => name.startsWith('@angular/') || name.startsWith('@rivinia/'),
  ),
);
assert.ok(
  !Object.keys(manifest.peerDependencies ?? {}).some(
    (name) => manifest.peerDependenciesMeta?.[name]?.optional !== true,
  ),
);
assert.deepEqual(Object.keys(await import(pathToFileURL(resolve(base, root.default)).href)), []);
console.log(
  'PASS: root style condition, physical CSS assets, empty runtime export, stylesheet side effects',
);

for (const name of [
  'theme.scss',
  'tailwind.css',
  'tailwind-v3.cjs',
  'bootstrap.css',
  'bootstrap-mapping.css',
  'consumer-tokens.css',
  'theme-ng-add.cjs',
  'theme-ng-add.schema.json',
  'theme-collection.json',
]) {
  assert.deepEqual(
    readFileSync(resolve(base, name)),
    readFileSync(resolve('projects/theme', name)),
    `${name} artifact differs`,
  );
}
assert.equal(manifest.exports['./scss'].sass, './theme.scss');
assert.equal(manifest.exports['./tailwind-v3'], './tailwind-v3.cjs');
assert.equal(manifest.schematics, './theme-collection.json');
assert.ok(manifest.sideEffects.includes('**/*.scss'));
console.log('PASS: all styling adapters and schematic assets preserved');
