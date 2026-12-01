import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const label = process.argv[2];
if (!label || !/^[a-z0-9-]+$/.test(label)) throw new Error('Pass a new artifact label.');
const work = join(root, 'dist/table-hardening', label);
mkdirSync(work, { recursive: true });
const dependencies = join(work, 'node_modules/@rivinia');
mkdirSync(dependencies, { recursive: true });
cpSync(join(root, 'dist/table'), join(dependencies, 'table'), { recursive: true });
symlinkSync(join(root, 'dist/core'), join(dependencies, 'core'), 'dir');
cpSync(join(import.meta.dirname, 'fixture'), work, { recursive: true });
const write = (name, json) => writeFileSync(join(work, name), JSON.stringify(json));
const config = JSON.parse(readFileSync(join(root, 'tsconfig.json')));
write('tsconfig.json', { ...config, files: ['hardening.browser.ts', 'hardening.server.ts'] });
write('angular.json', {
  version: 1,
  projects: {
    hardening: {
      root: '',
      projectType: 'application',
      architect: {
        build: {
          builder: '@angular/build:application',
          options: {
            browser: 'hardening.browser.ts',
            server: 'hardening.server.ts',
            index: 'index.html',
            tsConfig: 'tsconfig.json',
            outputMode: 'static',
            outputPath: 'out',
            optimization: true,
          },
        },
      },
    },
  },
});
writeFileSync(
  join(work, 'index.html'),
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Table hardening</title><base href="/"></head><body><hardening-app></hardening-app></body></html>',
);
execFileSync(join(root, 'node_modules/.bin/ng'), ['build', 'hardening'], {
  cwd: work,
  stdio: 'inherit',
});
const shell = readFileSync(join(work, 'index.html'), 'utf8');
for (const route of ['plain', 'rivinia']) {
  const file = join(work, 'out/browser', route, 'index.html');
  const html = readFileSync(file, 'utf8');
  const scripts = html.match(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g);
  if (!scripts?.length) throw new Error('Missing browser entry scripts.');
  writeFileSync(
    join(work, route + '-client.html'),
    shell.replace('</body>', scripts.join('') + '</body>'),
  );
}
