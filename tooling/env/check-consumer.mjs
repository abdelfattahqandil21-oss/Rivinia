import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);

const repository = resolve('.');
const fixtureRoot = mkdtempSync(join(tmpdir(), 'rivinia-env-consumer-'));

const consumer = join(fixtureRoot, 'env-consumer');
const online = process.argv.includes('--online');

let success = false;

function run(command, args, cwd = consumer) {
  execFileSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: {
      ...process.env,
      CI: 'true',
      NG_CLI_ANALYTICS: 'false',
    },
  });
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

function generate(command, args = []) {
  run('pnpm', [
    'exec',
    'ng',
    'generate',
    '@rivinia/env:' + command,
    '--interactive=false',
    ...args,
  ]);
}

function javascriptFingerprints(root) {
  const files = [];

  function walk(directory, prefix = '') {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = join(directory, entry.name);
      const relative = prefix + entry.name;

      if (entry.isDirectory()) {
        walk(file, relative + '/');
      } else if (entry.isFile() && entry.name.endsWith('.js')) {
        files.push({
          path: relative,
          sha256: createHash('sha256').update(readFileSync(file)).digest('hex'),
        });
      }
    }
  }

  walk(root);

  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

try {
  console.log('Fixture:', fixtureRoot);

  console.log('=== BUILD AND PACK ENV ===');

  run('pnpm', ['build:env'], repository);

  run(
    'npm',
    [
      'pack',
      resolve(repository, 'dist/env'),
      '--ignore-scripts',
      '--pack-destination',
      fixtureRoot,
    ],
    repository,
  );

  const tarballs = readdirSync(fixtureRoot).filter((name) => name.endsWith('.tgz'));

  assert.equal(tarballs.length, 1);

  const tarball = join(fixtureRoot, tarballs[0]);

  console.log('=== CREATE INDEPENDENT ANGULAR CONSUMER ===');

  run(
    'pnpm',
    [
      'exec',
      'ng',
      'new',
      'env-consumer',
      '--directory',
      consumer,
      '--skip-install',
      '--skip-git',
      '--defaults',
      '--interactive=false',
      '--ssr=false',
      '--routing=false',
      '--style=css',
      '--package-manager=pnpm',
    ],
    repository,
  );

  const manifestPath = join(consumer, 'package.json');
  const manifest = readJson(manifestPath);

  for (const section of ['dependencies', 'devDependencies']) {
    for (const name of Object.keys(manifest[section] ?? {})) {
      try {
        const installed = require(name + '/package.json');

        manifest[section][name] = installed.version;
      } catch {
        // Preserve generator requirements when the package
        // is not installed in the Rivinia workspace.
      }
    }
  }

  manifest.devDependencies ??= {};

  manifest.devDependencies['@rivinia/env'] = 'file:' + tarball;

  manifest.devDependencies['@angular-devkit/schematics'] = '22.3.0';

  writeJson(manifestPath, manifest);

  const installArgs = ['install', '--ignore-scripts', '--no-frozen-lockfile'];

  if (!online) {
    installArgs.push('--offline');
  }

  run('pnpm', installArgs);

  console.log('=== PREPARE EXPLICIT CSR OUTPUT ===');

  const workspacePath = join(consumer, 'angular.json');

  const workspace = readJson(workspacePath);

  const projectName = 'env-consumer';
  const project = workspace.projects[projectName];
  const targets = project.architect ?? project.targets;
  const build = targets.build;

  build.options.outputPath = 'dist/env-consumer';

  assert.ok(project.sourceRoot);

  writeJson(workspacePath, workspace);

  const originalWorkspace = readFileSync(workspacePath);

  const base = join(consumer, project.sourceRoot, 'environments', 'environment.ts');

  const development = join(
    consumer,
    project.sourceRoot,
    'environments',
    'environment.development.ts',
  );

  const planFile = '.rivinia/env/plan.json';
  const receiptFile = '.rivinia/env/receipt.json';

  const selection = [
    '--project=' + projectName,
    '--environments=development',
    '--environments=production',
  ];

  console.log('=== READ-ONLY INSPECT ===');

  generate('inspect', ['--project=' + projectName]);

  assert.deepEqual(readFileSync(workspacePath), originalWorkspace);

  assert.equal(existsSync(base), false);

  console.log('=== DRY-RUN PLANNING ===');

  generate('plan', [...selection, '--plan-file=' + planFile, '--dry-run']);

  assert.equal(existsSync(join(consumer, planFile)), false);

  console.log('=== PLAN AND VALIDATE ===');

  generate('plan', [...selection, '--plan-file=' + planFile]);

  const plan = readJson(join(consumer, planFile));

  assert.match(plan.digest, /^[a-f0-9]{64}$/u);

  assert.deepEqual(readFileSync(workspacePath), originalWorkspace);

  generate('validate-plan', ['--plan-file=' + planFile, '--reviewed-digest=' + plan.digest]);

  console.log('=== REVIEWED APPLY ===');

  generate('apply', [
    '--plan-file=' + planFile,
    '--reviewed-digest=' + plan.digest,
    '--receipt-file=' + receiptFile,
  ]);

  assert.equal(existsSync(base), true);
  assert.equal(existsSync(development), true);

  const receipt = readJson(join(consumer, receiptFile));

  assert.match(receipt.digest, /^[a-f0-9]{64}$/u);

  console.log('=== IDEMPOTENT FRESH PLANNING ===');

  const freshPlanFile = '.rivinia/env/fresh-plan.json';

  generate('plan', [...selection, '--plan-file=' + freshPlanFile]);

  const freshPlan = readJson(join(consumer, freshPlanFile));

  assert.deepEqual(freshPlan.operations, []);

  console.log('=== GUARDED REVERSAL ===');

  generate('revert', ['--receipt-file=' + receiptFile, '--reviewed-digest=' + receipt.digest]);

  assert.equal(existsSync(base), false);
  assert.equal(existsSync(development), false);

  assert.deepEqual(readFileSync(workspacePath), originalWorkspace);

  assert.equal(existsSync(join(consumer, receiptFile + '.reverted.json')), true);

  console.log('=== REPLAY REJECTION ===');

  assert.throws(() =>
    generate('revert', ['--receipt-file=' + receiptFile, '--reviewed-digest=' + receipt.digest]),
  );

  console.log('=== ONE-SHOT SETUP FACTORY ===');

  generate('ng-add', [...selection, '--receipt-file=.rivinia/env/setup-receipt.json']);

  assert.equal(existsSync(base), true);
  assert.equal(existsSync(development), true);

  console.log('=== PUBLIC PACKAGE EXPORTS ===');

  run(process.execPath, [
    '--input-type=module',
    '-e',
    [
      "import assert from 'node:assert/strict';",
      "import * as env from '@rivinia/env';",
      'assert.deepEqual(Object.keys(env), []);',
      'await assert.rejects(',
      "  import('@rivinia/env/schematics/collection.json'),",
      "  { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' }",
      ');',
    ].join('\n'),
  ]);

  console.log('=== BASELINE PRODUCTION BUILD ===');

  run('pnpm', [
    'exec',
    'ng',
    'build',
    projectName,
    '--configuration=production',
    '--output-path=dist/baseline',
  ]);

  const baseline = javascriptFingerprints(join(consumer, 'dist/baseline'));

  assert.ok(baseline.length > 0);

  const mainPath = join(consumer, project.sourceRoot, 'main.ts');

  const main = readFileSync(mainPath, 'utf8');

  writeFileSync(
    mainPath,
    main +
      "\nimport type { BaseEnvironment } from '@rivinia/env';\n" +
      'export type EnvConsumerContract = BaseEnvironment;\n',
  );

  console.log('=== TYPE-ONLY CONSUMER BUILD ===');

  run('pnpm', [
    'exec',
    'ng',
    'build',
    projectName,
    '--configuration=production',
    '--output-path=dist/typed',
  ]);

  const typed = javascriptFingerprints(join(consumer, 'dist/typed'));

  assert.deepEqual(typed, baseline);

  console.log('PASS: identical emitted JavaScript fingerprints');
  console.log('PASS: packed consumer command lifecycle');
  console.log('ENV PACKED CONSUMER VERIFICATION PASSED');

  success = true;
} finally {
  if (success) {
    rmSync(fixtureRoot, {
      recursive: true,
      force: true,
    });
  } else {
    console.error('Consumer fixture retained for investigation:', fixtureRoot);
  }
}
