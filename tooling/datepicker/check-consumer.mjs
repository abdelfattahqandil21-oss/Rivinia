import { execFileSync } from 'node:child_process';
import {
  existsSync,
  cpSync,
  mkdirSync,
  readFileSync,
  mkdtempSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { brotliCompressSync, gzipSync } from 'node:zlib';
const root = resolve(import.meta.dirname, '../..');
const parent = join(root, 'dist/e2e');
mkdirSync(parent, { recursive: true });
// Build in a fresh directory; never delete previous evidence.
const fixture = mkdtempSync(join(parent, 'datepicker-build-'));
const modules = join(root, 'node_modules');
const run = (bin, args, options = {}) => execFileSync(bin, args, { cwd: fixture, ...options });
const cli = (name) => join(modules, '.bin', name);
const json = (name, value) => writeFileSync(join(fixture, name), JSON.stringify(value, null, 2));
mkdirSync(join(fixture, 'node_modules/@rivinia'), { recursive: true });
for (const dependency of ['@angular', '@types', 'rxjs', 'tslib']) {
  symlinkSync(join(modules, dependency), join(fixture, 'node_modules', dependency), 'dir');
}
cpSync(join(root, 'e2e/datepicker/fixture'), fixture, { recursive: true });
cpSync(join(root, 'projects/theme/theme.css'), join(fixture, 'theme.css'));
writeFileSync(
  join(fixture, 'global.css'),
  'html,body{margin:0;min-height:100%;font:16px system-ui;}main{padding:1rem}.examples{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr));}section{min-width:0;}output{display:block;margin:.5rem;overflow-wrap:anywhere}',
);
for (const name of ['core', 'modal', 'datepicker']) {
  const target = join(fixture, 'node_modules/@rivinia', name);
  mkdirSync(target);
  const [{ filename }] = JSON.parse(
    run('npm', ['pack', join(root, 'dist', name), '--offline', '--json'], { encoding: 'utf8' }),
  );
  run('tar', ['-xzf', filename, '-C', target, '--strip-components=1']);
}
const manifest = JSON.parse(
  readFileSync(join(fixture, 'node_modules/@rivinia/datepicker/package.json'), 'utf8'),
);
assert.deepEqual(
  Object.keys(manifest.exports).sort(),
  [
    '.',
    './headless',
    './primitives',
    './calendar',
    './date',
    './time',
    './datetime',
    './range',
    './package.json',
    './theme.css',
    './ui',
  ].sort(),
);
assert.deepEqual(Object.keys(manifest.dependencies).sort(), ['@rivinia/core', 'tslib']);
assert.deepEqual(Object.keys(manifest.peerDependencies).sort(), [
  '@angular/common',
  '@angular/core',
  '@angular/forms',
]);
const styles = [
  'theme.css',
  'node_modules/@rivinia/modal/theme.css',
  'node_modules/@rivinia/datepicker/theme.css',
  'global.css',
];
for (const name of ['toast', 'table']) {
  const asset = `node_modules/@rivinia/${name}/theme.css`;
  if (existsSync(join(fixture, asset))) styles.splice(1, 0, asset);
}
const tsconfig = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
json('tsconfig.app.json', {
  compilerOptions: { ...tsconfig.compilerOptions, types: ['node'] },
  angularCompilerOptions: tsconfig.angularCompilerOptions,
  files: ['main.ts', 'main.server.ts'],
});
json('angular.json', {
  version: 1,
  cli: { analytics: false },
  projects: {
    consumer: {
      root: '',
      projectType: 'application',
      architect: {
        build: {
          builder: '@angular/build:application',
          options: {
            index: 'index.html',
            browser: 'main.ts',
            server: 'main.server.ts',
            outputMode: 'static',
            tsConfig: 'tsconfig.app.json',
            optimization: true,
            outputHashing: 'all',
            styles,
            outputPath: 'out',
          },
        },
      },
    },
  },
});
run(cli('tsc'), ['-p', 'tsconfig.app.json', '--noEmit'], { stdio: 'inherit' });
run(cli('ngc'), ['-p', 'tsconfig.app.json', '--noEmit'], { stdio: 'inherit' });
run(cli('ng'), ['build', 'consumer'], { stdio: 'inherit' });
const html = readFileSync(join(fixture, 'out/browser/index.html'), 'utf8');
assert.match(html, /rv-datepicker/);
assert.doesNotMatch(html, /data-modal-id=/);
const stable = join(parent, 'datepicker-consumer');
assert.match(
  readFileSync(join(fixture, 'node_modules/@rivinia/datepicker/theme.css'), 'utf8'),
  /@layer rivinia-datepicker/,
);
// Copy only the generated output. Previous hashed assets remain available.
mkdirSync(join(stable, 'out'), { recursive: true });
cpSync(join(fixture, 'out'), join(stable, 'out'), { recursive: true });
const bare = JSON.parse(readFileSync(join(fixture, 'angular.json'), 'utf8'));
bare.projects.consumer.architect.build.options.styles = ['global.css'];
bare.projects.consumer.architect.build.options.outputPath = 'bare';
bare.projects.consumer.architect.build.options.baseHref = '/bare/';
json('angular.json', bare);
run(cli('ng'), ['build', 'consumer'], { stdio: 'inherit' });
cpSync(join(fixture, 'bare/browser'), join(stable, 'out/browser/bare'), { recursive: true });
for (const entry of [
  'rivinia-datepicker.mjs',
  'rivinia-datepicker-headless.mjs',
  'rivinia-datepicker-primitives.mjs',
  'rivinia-datepicker-calendar.mjs',
  'rivinia-datepicker-date.mjs',
  'rivinia-datepicker-time.mjs',
  'rivinia-datepicker-datetime.mjs',
  'rivinia-datepicker-range.mjs',
  'rivinia-datepicker-ui.mjs',
]) {
  const bytes = readFileSync(join(root, 'dist/datepicker/fesm2022', entry));
  console.log(
    JSON.stringify({
      entry,
      raw: bytes.length,
      gzip: gzipCompress(bytes),
      brotli: brotliCompressSync(bytes).length,
    }),
  );
}
function gzipCompress(bytes) {
  return gzipSync(bytes).length;
}
console.log(
  'Packed strict TypeScript, AOT, production prerender and public package checks passed.',
);
