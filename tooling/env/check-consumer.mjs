import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';

import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { NodeWorkflow } from '@angular-devkit/schematics/tools';
import { lastValueFrom } from 'rxjs';

const require = createRequire(import.meta.url);

const repository = resolve('.');
const fixtureRoot = mkdtempSync(join(tmpdir(), 'rivinia-env-consumer-'));

const consumer = join(fixtureRoot, 'env-consumer');
const angularCliRequire = createRequire(require.resolve('@angular/cli/bin/ng.js'));
const online = process.argv.includes('--online');
const freshAdd = process.argv.includes('--fresh-add');
const scalarAdd = process.argv.includes('--scalar-add');

let success = false;

function run(command, args, cwd = consumer, stdio = 'inherit') {
  execFileSync(command, args, {
    cwd,
    stdio,
    env: {
      ...process.env,
      CI: 'true',
      NG_CLI_ANALYTICS: 'false',
      ...(!online && { npm_config_offline: 'true' }),
    },
  });
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

function generate(command, args = [], capture = false) {
  run(
    'pnpm',
    ['exec', 'ng', 'generate', '@rivinia/env:' + command, '--interactive=false', ...args],
    consumer,
    capture ? 'pipe' : 'inherit',
  );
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

async function checkConsumer() {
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

  // Invoke the workspace generator directly because the workspace-local CLI
  // discovers this repository even when it starts in the fixture directory.
  const workspaceGenerator = angularCliRequire.resolve('@schematics/angular/package.json');
  const collection = resolve(dirname(workspaceGenerator), readJson(workspaceGenerator).schematics);
  const workflow = new NodeWorkflow(fixtureRoot, {
    packageManager: 'pnpm',
    schemaValidation: true,
  });
  await lastValueFrom(
    workflow.execute({
      collection,
      schematic: 'ng-new',
      options: {
        name: 'env-consumer',
        version: readJson(require.resolve('@angular/cli/package.json')).version,
        directory: 'env-consumer',
        skipInstall: true,
        skipGit: true,
        skipTests: true,
        ssr: false,
        routing: false,
        style: 'css',
        packageManager: 'pnpm',
      },
    }),
    { defaultValue: undefined },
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

  if (!freshAdd) manifest.devDependencies['@rivinia/env'] = 'file:' + tarball;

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

  const protectOwnedPaths = () => {
    const ignorePath = join(consumer, '.prettierignore');
    const existing = existsSync(ignorePath) ? readFileSync(ignorePath, 'utf8') : '';
    writeFileSync(
      ignorePath,
      existing +
        '\n/angular.json\n/' +
        project.sourceRoot +
        '/environments/environment.ts\n/' +
        project.sourceRoot +
        '/environments/environment.development.ts\n',
    );
    assert.ok(existsSync(join(consumer, 'node_modules/prettier/package.json')));
  };
  const assertReceiptBytes = (receipt) => {
    for (const operation of receipt.plan.operations) {
      assert.equal(
        createHash('sha256')
          .update(readFileSync(join(consumer, operation.path)))
          .digest('hex'),
        operation.after,
        operation.path,
      );
    }
  };

  const assertReversalMarker = (path, digest) => {
    const bytes = readFileSync(join(consumer, path));
    const text = bytes.toString('utf8');

    assert.ok(text.endsWith('\n'), 'Reversal marker must end with an LF newline.');
    assert.ok(
      !text.endsWith('\\n'),
      'Reversal marker must not contain a literal backslash-n suffix.',
    );
    assert.deepEqual(JSON.parse(text), {
      schemaVersion: 1,
      receiptDigest: digest,
      state: 'reverted',
    });
  };

  if (freshAdd) {
    protectOwnedPaths();
    console.log('=== FRESH ANGULAR CLI INSTALLATION ===');
    const mappingFile = '.rivinia/env/ng-add-mapping.json';
    const setupReceipt = '.rivinia/env/ng-add-receipt.json';
    const relativeBase = project.sourceRoot + '/environments/environment.ts';
    mkdirSync(join(consumer, '.rivinia/env'), { recursive: true });
    writeJson(join(consumer, mappingFile), {
      applications: [
        {
          project: projectName,
          basePath: relativeBase,
          baseProduction: true,
          environments: [
            {
              name: 'development',
              configuration: 'development',
              production: false,
              path: project.sourceRoot + '/environments/environment.development.ts',
            },
            {
              name: 'production',
              configuration: 'production',
              production: true,
              path: relativeBase,
            },
          ],
        },
      ],
    });

    const installedEnv = join(consumer, 'node_modules/@rivinia/env/package.json');
    assert.equal(existsSync(installedEnv), false);
    run('pnpm', [
      'exec',
      'ng',
      'add',
      tarball,
      '--skip-confirmation',
      '--interactive=false',
      ...(scalarAdd
        ? ['--project-list=' + projectName, '--environment-list=development,production']
        : ['--project=' + projectName, '--mapping-file=' + mappingFile]),
      '--receipt-file=' + setupReceipt,
    ]);
    assert.equal(
      readJson(installedEnv).version,
      readJson(join(repository, 'dist/env/package.json')).version,
    );
    assert.equal(existsSync(base), true);
    assert.equal(existsSync(development), true);
    const installedReceipt = readJson(join(consumer, setupReceipt));
    assert.match(installedReceipt.digest, /^[a-f0-9]{64}$/u);
    assert.deepEqual(
      installedReceipt.plan.choices.applications[0].environments.map(({ name }) => name),
      ['development', 'production'],
    );
    assertReceiptBytes(installedReceipt);
    generate('revert', [
      '--receipt-file=' + setupReceipt,
      '--reviewed-digest=' + installedReceipt.digest,
    ]);
    assertReversalMarker(setupReceipt + '.reverted.json', installedReceipt.digest);
    assert.equal(existsSync(base), false);
    assert.equal(existsSync(development), false);
    assert.deepEqual(readFileSync(workspacePath), originalWorkspace);
    console.log(
      'PASS: fresh ng add installed the tarball, applied exact choices and reverted exact bytes',
    );
    return;
  }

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

  console.log('=== ACTIVE FORMATTER SAFETY (NO PROTECTION) ===');
  const applyArgs = [
    '--plan-file=' + planFile,
    '--reviewed-digest=' + plan.digest,
    '--receipt-file=' + receiptFile,
  ];
  assert.ok(existsSync(join(consumer, 'node_modules/prettier/package.json')));
  assert.throws(() => generate('apply', applyArgs, true), /Env byte-preserving operations/u);
  assert.deepEqual(readFileSync(workspacePath), originalWorkspace);
  assert.equal(existsSync(base), false);
  assert.equal(existsSync(development), false);
  assert.equal(existsSync(join(consumer, receiptFile)), false);
  protectOwnedPaths();
  console.log(
    'PASS: unprotected formatter rejected before mutation; scoped protection configured by fixture owner',
  );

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
  assertReceiptBytes(receipt);

  console.log('=== IDEMPOTENT FRESH PLANNING ===');

  const freshPlanFile = '.rivinia/env/fresh-plan.json';

  generate('plan', [...selection, '--plan-file=' + freshPlanFile]);

  const freshPlan = readJson(join(consumer, freshPlanFile));

  assert.deepEqual(freshPlan.operations, []);

  console.log('=== GUARDED REVERSAL ===');

  generate('revert', ['--receipt-file=' + receiptFile, '--reviewed-digest=' + receipt.digest]);
  assertReversalMarker(receiptFile + '.reverted.json', receipt.digest);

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
}

try {
  await checkConsumer();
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
