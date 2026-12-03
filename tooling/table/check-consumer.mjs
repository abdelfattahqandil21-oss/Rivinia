import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { resolve, join } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '../..');
const fixture = join(root, 'dist/e2e/table-consumer');
const source = join(root, 'e2e/table/fixture');
const installed = join(fixture, 'node_modules/@rivinia/table');
const workspaceModules = join(root, 'node_modules');
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2));
const run = (bin, args, options = {}) => execFileSync(bin, args, { cwd: fixture, ...options });
const cli = (name) => join(workspaceModules, '.bin', name);

rmSync(installed, { recursive: true, force: true });
mkdirSync(installed, { recursive: true });
for (const dependency of ['@angular', '@types', 'rxjs', 'tslib']) {
  try {
    symlinkSync(
      join(workspaceModules, dependency),
      join(fixture, 'node_modules', dependency),
      'dir',
    );
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}
cpSync(source, fixture, { recursive: true });

for (const name of ['core', 'table']) {
  const target = join(fixture, 'node_modules/@rivinia', name);
  if (name === 'core') {
    rmSync(target, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
  }
  const [{ filename }] = JSON.parse(
    run('npm', ['pack', join(root, 'dist', name), '--offline', '--json'], { encoding: 'utf8' }),
  );
  run('tar', ['-xzf', filename, '-C', target, '--strip-components=1']);
}
const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
assert.deepEqual(
  Object.keys(manifest.exports).sort(),
  ['.', './headless', './ui', './package.json', './theme.css'].sort(),
);
assert.equal(manifest.exports['./theme.css'], './theme.css');
assert.ok(readFileSync(join(installed, 'theme.css'), 'utf8').includes('@layer rivinia-table'));
assert.deepEqual(Object.keys(manifest.dependencies), ['@rivinia/core', 'tslib']);
assert.deepEqual(Object.keys(manifest.peerDependencies).sort(), [
  '@angular/common',
  '@angular/core',
]);

const options = {
  index: 'index.html',
  browser: 'main.ts',
  tsConfig: 'tsconfig.app.json',
  optimization: true,
  outputHashing: 'all',
  outputPath: 'out',
};
writeJson(join(fixture, 'angular.json'), {
  version: 1,
  projects: {
    consumer: {
      root: '',
      projectType: 'application',
      architect: {
        build: {
          builder: '@angular/build:application',
          options,
          configurations: {
            hydration: {
              server: 'main.server.ts',
              outputMode: 'static',
              outputPath: 'hydration',
              styles: ['styles.css'],
            },
            bare: { outputPath: 'bare', baseHref: '/bare/' },
            dynamic: {
              browser: 'dynamic.browser.ts',
              styles: ['styles.css'],
              server: 'dynamic.server.ts',
              ssr: { entry: 'request.server.ts' },
              outputMode: 'server',
              tsConfig: 'tsconfig.dynamic.json',
              outputPath: 'dynamic',
            },
            headless: {
              browser: 'headless.ts',
              tsConfig: 'tsconfig.headless.json',
              outputPath: 'headless',
            },
            baseline: {
              browser: 'baseline.ts',
              tsConfig: 'tsconfig.baseline.json',
              outputPath: 'baseline',
            },
          },
        },
      },
    },
  },
});
const tsconfig = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
const config = (files) => ({
  compilerOptions: { ...tsconfig.compilerOptions, types: ['node'] },
  angularCompilerOptions: tsconfig.angularCompilerOptions,
  files,
});
writeJson(
  join(fixture, 'tsconfig.app.json'),
  config(['main.ts', 'main.server.ts', 'contracts.ts']),
);
writeJson(
  join(fixture, 'tsconfig.dynamic.json'),
  config(['dynamic.browser.ts', 'dynamic.server.ts', 'request.server.ts']),
);
writeJson(join(fixture, 'tsconfig.headless.json'), config(['headless.ts']));
writeJson(join(fixture, 'tsconfig.baseline.json'), config(['baseline.ts']));
writeJson(join(fixture, 'tsconfig.negative.json'), config(['negative.ts']));

run(cli('tsc'), ['-p', 'tsconfig.app.json', '--noEmit'], { stdio: 'inherit' });
run(cli('ngc'), ['-p', 'tsconfig.app.json', '--noEmit'], { stdio: 'inherit' });

const consumer = readFileSync(join(fixture, 'consumer.ts'), 'utf8');
const invalid = [
  ['rowKey="id"', 'rowKey="active"', /TS2322.*TableRowKey/],
  ['value.toUpperCase()', 'value.toFixed()', /TS2551.*toFixed.*string/],
  ['value.count', 'value.missing', /TS2339.*missing.*count/],
  ['value.toFixed(1)', 'value.toUpperCase()', /TS2339.*toUpperCase.*number/],
  ['truth(value)', 'truth(value.toFixed())', /TS2339.*toFixed.*boolean/],
  ['{{ row.id }}', '{{ row.missing }}', /TS2339.*missing.*RecordRow/],
  [' [rowKey]="key"', '', /NG8008.*rowKey/],
];
let negative = consumer;
for (const [valid, bad] of invalid) {
  assert.ok(negative.includes(valid), `Expected positive binding: ${valid}`);
  negative = negative.replace(valid, bad);
}
writeFileSync(join(fixture, 'negative.ts'), negative);
const result = (() => {
  try {
    run(cli('ngc'), ['-p', 'tsconfig.negative.json', '--noEmit'], { stdio: 'pipe' });
  } catch (error) {
    return error.stderr.toString().replace(/\u001b\[[0-9;]*m/g, '');
  }
  assert.fail('Invalid Angular consumer unexpectedly compiled');
})();
assert.equal([...result.matchAll(/ - error (?:TS|NG)\d+:/g)].length, invalid.length);
for (const [, , diagnostic] of invalid) assert.match(result, diagnostic);
console.log(
  'Packed strict TypeScript and Angular AOT passed. Angular rejected all seven invalid bindings.',
);

for (const configuration of ['hydration', 'baseline', 'headless', 'dynamic']) {
  run(cli('ng'), ['build', 'consumer', '--configuration', configuration, '--stats-json'], {
    stdio: 'inherit',
  });
}

function sizes(directory, files) {
  return files.reduce(
    ([raw, gzip, brotli], name) => {
      const bytes = readFileSync(join(directory, name));
      return [
        raw + bytes.length,
        gzip + gzipSync(bytes).length,
        brotli + brotliCompressSync(bytes).length,
      ];
    },
    [0, 0, 0],
  );
}
const rows = [];
const modules = join(installed, 'fesm2022');
for (const entry of readdirSync(modules).filter((file) => file.endsWith('.mjs'))) {
  rows.push([entry, ...sizes(modules, [entry])]);
}
function browserSizes(configuration) {
  const folder = join(fixture, configuration, 'browser');
  return sizes(
    folder,
    readdirSync(folder).filter((entry) => entry.endsWith('.js')),
  );
}
const baseline = browserSizes('baseline');
const hydration = browserSizes('hydration');
rows.push(['empty Angular browser baseline', ...baseline]);
rows.push(['packed hydrated browser fixture', ...hydration]);
const headless = browserSizes('headless');
rows.push(['packed headless browser fixture', ...headless]);
rows.push(['UI fixture delta', ...hydration.map((size, index) => size - baseline[index])]);
rows.push(['headless fixture delta', ...headless.map((size, index) => size - baseline[index])]);
console.table(rows.map(([artifact, raw, gzip, brotli]) => ({ artifact, raw, gzip, brotli })));

const ssrPath = join(fixture, 'hydration/browser/index.html');
const firstSSR = readFileSync(ssrPath, 'utf8');
run(cli('ng'), ['build', 'consumer', '--configuration', 'hydration', '--stats-json'], {
  stdio: 'inherit',
});
assert.equal(readFileSync(ssrPath, 'utf8'), firstSSR);
console.log('Two production prerenders emitted byte-identical HTML.');
run(cli('ng'), ['build', 'consumer', '--configuration', 'bare'], { stdio: 'inherit' });
cpSync(join(fixture, 'bare/browser'), join(fixture, 'hydration/browser/bare'), { recursive: true });

const installedModules = (configuration) => {
  const stats = JSON.parse(
    readFileSync(join(fixture, configuration, 'browser-stats.json'), 'utf8'),
  );
  return Object.values(stats.outputs).flatMap((output) =>
    Object.entries(output.inputs).flatMap(([file, input]) =>
      file.startsWith('node_modules/@rivinia/table/') && input.bytesInOutput
        ? [[file.split('/').at(-1), input.bytesInOutput]]
        : [],
    ),
  );
};
assert.deepEqual(installedModules('baseline'), []);
assert.deepEqual(
  installedModules('headless')
    .map(([file]) => file)
    .sort(),
  ['rivinia-table-headless.mjs', 'rivinia-table.mjs'],
);
assert.deepEqual(
  installedModules('hydration')
    .map(([file]) => file)
    .sort(),
  ['rivinia-table-headless.mjs', 'rivinia-table-ui.mjs', 'rivinia-table.mjs', 'theme.css'],
);
console.table(installedModules('hydration').map(([module, bytes]) => ({ module, bytes })));

const { renderTableRequest } = await import(
  new URL('dynamic/server/server.mjs', `file://${fixture}/`)
);
const organizations = ['tenant-alpha', 'tenant-bravo', 'tenant-charlie', 'tenant-delta'];
const html = await Promise.all(
  organizations.map(async (name) => {
    const response = await renderTableRequest(`http://localhost/?organization=${name}`);
    assert.equal(response?.status, 200);
    return response.text();
  }),
);
for (const [index, output] of html.entries()) {
  assert.ok(output.includes('ngh='));
  for (const [other, name] of organizations.entries()) {
    assert.equal(output.includes(name), index === other);
  }
}
console.log('Four concurrent dynamic SSR requests rendered isolated Table data.');
