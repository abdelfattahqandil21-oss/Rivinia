#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const releaseDir = join(root, 'dist/release-alpha-2');
const policy = JSON.parse(readFileSync(join(releaseDir, 'release-index.json'), 'utf8'));
const outputPath = join(root, 'docs/quality/results/consumer-bundles-alpha-2-2026-12-04.json');
const fixture = mkdtempSync(join(root, 'dist/quality-consumer-alpha-2-'));
const packageSpec = [
  [
    'core',
    "import { createLatestOperation } from '@rivinia/core';\nconst probe = createLatestOperation;",
  ],
  [
    'env',
    "import type { BaseEnvironment } from '@rivinia/env';\nconst probe: BaseEnvironment | null = null;",
  ],
  ['http', "import { joinUrl } from '@rivinia/http';\nconst probe = joinUrl('/api/', 'items');"],
  [
    'i18n',
    "import { formatIcu } from '@rivinia/i18n';\nconst probe = formatIcu('Hello {name}', { name: 'Rivinia' }, 'en');",
  ],
  ['theme', 'const probe: unknown = null;'],
  [
    'select',
    "import { RiviniaSelectComponent } from '@rivinia/select/ui';\nconst probe = RiviniaSelectComponent;",
  ],
  [
    'table',
    "import { RiviniaTableComponent } from '@rivinia/table/ui';\nconst probe = RiviniaTableComponent;",
  ],
  [
    'toast',
    "import { RiviniaToastViewportComponent } from '@rivinia/toast/ui';\nconst probe = RiviniaToastViewportComponent;",
  ],
  [
    'modal',
    "import { RiviniaModalHostComponent } from '@rivinia/modal/ui';\nconst probe = RiviniaModalHostComponent;",
  ],
  [
    'datepicker',
    "import { RiviniaDatepickerComponent } from '@rivinia/datepicker/ui';\nconst probe = RiviniaDatepickerComponent;",
  ],
];

function run(command, args, options = {}) {
  try {
    return execFileSync(command, args, { cwd: fixture, encoding: 'utf8', ...options });
  } catch (error) {
    process.stderr.write(error.stdout?.toString() ?? '');
    process.stderr.write(error.stderr?.toString() ?? '');
    throw error;
  }
}

function writeJson(path, value) {
  writeFileSync(join(fixture, path), `${JSON.stringify(value, null, 2)}\n`);
}

const artifacts = Object.fromEntries(policy.artifacts.map((item) => [item.name, item]));
const namespace = join(fixture, 'node_modules/@rivinia');
mkdirSync(namespace, { recursive: true });
for (const item of policy.artifacts) {
  const archive = join(releaseDir, item.filename);
  const actualHash = createHash('sha256').update(readFileSync(archive)).digest('hex');
  if (actualHash !== item.sha256) throw new Error(`Artifact hash mismatch: ${item.name}`);
  const packageDir = join(namespace, item.name.slice('@rivinia/'.length));
  mkdirSync(packageDir);
  run('tar', ['-xzf', archive, '-C', packageDir, '--strip-components=1']);
}

writeJson('package.json', { name: 'rivinia-quality-consumer', private: true });
writeFileSync(
  join(fixture, 'index.html'),
  '<!doctype html><html><head><meta charset="utf-8"><title>Rivinia consumer baseline</title></head><body><quality-root></quality-root></body></html>\n',
);
writeJson('tsconfig.app.json', {
  extends: join(root, 'tsconfig.json'),
  compilerOptions: { outDir: './out-tsc/app', types: [] },
  angularCompilerOptions: {
    strictTemplates: true,
    strictInjectionParameters: true,
    strictInputAccessModifiers: true,
    enableI18nLegacyMessageIdFormat: false,
  },
  files: ['main.ts'],
});

function writeAngularConfig(styles) {
  writeJson('angular.json', {
    version: 1,
    cli: { analytics: false },
    projects: {
      consumer: {
        projectType: 'application',
        root: '',
        architect: {
          build: {
            builder: '@angular/build:application',
            options: {
              browser: 'main.ts',
              index: 'index.html',
              tsConfig: 'tsconfig.app.json',
              outputPath: 'out',
              styles,
              optimization: true,
              outputHashing: 'all',
            },
          },
        },
      },
    },
  });
}

function writeApp(probe = 'const probe: unknown = null;') {
  const code = `${probe}\n(globalThis as typeof globalThis & { __riviniaQualityProbe?: unknown }).__riviniaQualityProbe = probe;\n`;
  writeFileSync(
    join(fixture, 'main.ts'),
    `import { Component } from '@angular/core';\nimport { bootstrapApplication } from '@angular/platform-browser';\n${code}\n@Component({ selector: 'quality-root', standalone: true, template: '' })\nclass QualityConsumer {}\nvoid bootstrapApplication(QualityConsumer);\n`,
  );
}

const ng = join(root, 'node_modules/.bin/ng');
const baseline = join(fixture, 'baseline/browser');
writeApp();
writeAngularConfig([]);
console.log('Building the empty Angular consumer baseline.');
run(ng, ['build', 'consumer'], { stdio: 'pipe' });
mkdirSync(baseline, { recursive: true });
cpSync(join(fixture, 'out/browser'), baseline, { recursive: true });
const results = {};

for (const [library, probe] of packageSpec) {
  writeApp(probe);
  const styles = library === 'theme' ? ['node_modules/@rivinia/theme/theme.css'] : [];
  writeAngularConfig(styles);
  console.log(`Building @rivinia/${library} packed consumer.`);
  run(ng, ['build', 'consumer'], { stdio: 'pipe' });
  const candidate = join(fixture, 'out/browser');
  const analyzer = run(process.execPath, [
    join(root, 'tooling/quality/consumer-bundle-delta.mjs'),
    baseline,
    candidate,
  ]);
  results[`@rivinia/${library}`] = {
    entry:
      library === 'theme'
        ? './theme.css'
        : library === 'env'
          ? 'type-only root'
          : library === 'select' ||
              library === 'table' ||
              library === 'toast' ||
              library === 'modal' ||
              library === 'datepicker'
            ? './ui'
            : '.',
    artifacts:
      library === 'core'
        ? [artifacts['@rivinia/core']]
        : [artifacts['@rivinia/core'], artifacts[`@rivinia/${library}`]].filter(Boolean),
    ...JSON.parse(analyzer),
  };
}

const head = run('git', ['rev-parse', 'HEAD']).trim();
const tree = run('git', ['rev-parse', 'HEAD^{tree}']).trim();
const dirty = run('git', ['status', '--porcelain', '--untracked-files=all']).trim();
if (dirty || head !== policy.head || tree !== policy.tree) {
  throw new Error('Measure only from the clean source commit recorded by the release preflight.');
}
const final = {
  version: policy.version,
  measuredAt: '2026-12-04',
  sourceHead: policy.head,
  sourceTree: policy.tree,
  workingTreeIncluded: false,
  toolchain: {
    node: process.version,
    angular: '22.3.0',
    mode: 'optimized Angular application build',
  },
  method:
    'Each package was unpacked from the hash-verified release preflight tarball and referenced by one representative public entry in the same minimal Angular shell. Theme measures its CSS entry; Env measures its erased type-only root import. CSS is not added to the other package scenarios.',
  baselineBuild: 'pnpm-exec-angular-build-consumer',
  packageBuild: 'pnpm-exec-angular-build-consumer',
  results,
};
mkdirSync(join(root, 'docs/quality/results'), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(final, null, 2)}\n`);
console.log(`Wrote per-package consumer bundle deltas to ${outputPath}`);
