import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { brotliCompressSync, gzipSync } from 'node:zlib';
const root = resolve(import.meta.dirname, '../..');
const parent = join(root, 'dist/e2e');
mkdirSync(parent, { recursive: true });
// Build in a fresh directory; never delete previous evidence.
const fixture = mkdtempSync(join(parent, 'toast-build-'));
const modules = join(root, 'node_modules');
const run = (bin, args, options = {}) => execFileSync(bin, args, { cwd: fixture, ...options });
const cli = (name) => join(modules, '.bin', name);
const json = (name, value) => writeFileSync(join(fixture, name), JSON.stringify(value, null, 2));
mkdirSync(join(fixture, 'node_modules/@rivinia'), { recursive: true });
for (const dependency of ['@angular', '@types', 'rxjs', 'tslib']) {
  symlinkSync(join(modules, dependency), join(fixture, 'node_modules', dependency), 'dir');
}
cpSync(join(root, 'e2e/toast/fixture'), fixture, { recursive: true });
cpSync(join(root, 'projects/theme/theme.css'), join(fixture, 'theme.css'));
writeFileSync(join(fixture, 'global.css'), 'html,body{margin:0;min-height:100%;}');
writeFileSync(join(fixture, 'toast-theme.css'), "@import '@rivinia/toast/theme.css';");
for (const name of ['core', 'toast']) {
  const target = join(fixture, 'node_modules/@rivinia', name);
  mkdirSync(target);
  const [{ filename }] = JSON.parse(
    run('npm', ['pack', join(root, 'dist', name), '--offline', '--json'], { encoding: 'utf8' }),
  );
  run('tar', ['-xzf', filename, '-C', target, '--strip-components=1']);
}
const manifest = JSON.parse(
  readFileSync(join(fixture, 'node_modules/@rivinia/toast/package.json'), 'utf8'),
);
assert.deepEqual(
  Object.keys(manifest.exports).sort(),
  ['.', './headless', './package.json', './theme.css', './ui'].sort(),
);
assert.match(
  readFileSync(join(fixture, 'node_modules/@rivinia/toast/theme.css'), 'utf8'),
  /@layer rivinia-toast/,
);
assert.deepEqual(Object.keys(manifest.dependencies).sort(), ['@rivinia/core', 'tslib']);
assert.deepEqual(Object.keys(manifest.peerDependencies).sort(), [
  '@angular/common',
  '@angular/core',
]);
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
            styles: ['theme.css', 'toast-theme.css', 'global.css'],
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
assert.match(html, /rv-toast-viewport/);
assert.doesNotMatch(html, /data-toast-id=/);
const stable = join(parent, 'toast-consumer');
// Copy only the generated output. Previous hashed assets remain available.
mkdirSync(join(stable, 'out'), { recursive: true });
cpSync(join(fixture, 'out'), join(stable, 'out'), { recursive: true });
const bareConfig = JSON.parse(readFileSync(join(fixture, 'angular.json'), 'utf8'));
bareConfig.projects.consumer.architect.build.options.styles = ['global.css'];
bareConfig.projects.consumer.architect.build.options.outputPath = 'bare';
bareConfig.projects.consumer.architect.build.options.baseHref = '/bare/';
json('angular.json', bareConfig);
run(cli('ng'), ['build', 'consumer'], { stdio: 'inherit' });
cpSync(join(fixture, 'bare/browser'), join(stable, 'out/browser/bare'), { recursive: true });
for (const entry of ['rivinia-toast.mjs', 'rivinia-toast-headless.mjs', 'rivinia-toast-ui.mjs']) {
  const bytes = readFileSync(join(root, 'dist/toast/fesm2022', entry));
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
