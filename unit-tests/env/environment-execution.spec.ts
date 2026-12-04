import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { HostTree } from '@angular-devkit/schematics';
import { afterEach, describe, expect, it } from 'vitest';

import { prepareEnvironmentPlan } from '../../projects/env/schematics/execution/reconstruct-environment-plan.js';

import {
  stageEnvironmentApply,
  stageEnvironmentRevert,
} from '../../projects/env/schematics/execution/stage-environment-mutation.js';

import { validateEnvironmentPlan } from '../../projects/env/schematics/validation/validate-plan.js';

import { readMetadataJson } from '../../projects/env/schematics/validation/read-metadata-json.js';

import { canonicalJson, sha256 } from '../../projects/env/schematics/planning/plan-integrity.js';

import type { EnvironmentPlanChoices } from '../../projects/env/schematics/planning/environment-plan.types.js';

const roots: string[] = [];

const basePath = 'src/environments/environment.ts';
const developmentPath = 'src/environments/environment.development.ts';
const receiptPath = '.rivinia/env/receipt.json';

const choices: EnvironmentPlanChoices = {
  applications: [
    {
      project: 'app',
      basePath,
      baseProduction: true,
      environments: [
        {
          name: 'production',
          configuration: 'production',
          path: basePath,
          production: true,
        },
        {
          name: 'development',
          configuration: 'development',
          path: developmentPath,
          production: false,
        },
      ],
    },
  ],
};

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'rivinia-env-execution-'));
  roots.push(root);

  mkdirSync(join(root, 'src'));

  const workspace = JSON.stringify({
    version: 1,
    projects: {
      app: {
        projectType: 'application',
        root: '',
        sourceRoot: 'src',
        architect: {
          build: {
            builder: '@angular/build:application',
            options: { outputPath: 'dist/app' },
            defaultConfiguration: 'production',
            configurations: {
              production: {},
              development: {},
            },
          },
        },
      },
    },
  });

  const tree = new HostTree();

  for (const [path, content] of [
    ['angular.json', workspace],
    ['package.json', '{"version":"1.0.0"}'],
  ] as const) {
    writeFileSync(join(root, path), content);
    tree.create('/' + path, content);
  }

  return { root, tree, workspace };
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('ENV-SAFE-004: reviewed execution integrity', () => {
  it('rejects an invalid reviewed digest', () => {
    const { root, tree } = fixture();

    const { prepared } = prepareEnvironmentPlan(tree, root, choices);

    expect(() => validateEnvironmentPlan(prepared.plan, '0'.repeat(64))).toThrow();
  });

  it('rejects duplicate JSON metadata keys', () => {
    expect(() => readMetadataJson(new TextEncoder().encode('{"a":1,"a":2}'), 1024)).toThrow();
  });

  it('rejects forged operations even with a matching digest', () => {
    const { root, tree } = fixture();

    const { prepared } = prepareEnvironmentPlan(tree, root, choices);

    const { digest, ...originalPayload } = prepared.plan;

    expect(digest).toHaveLength(64);

    const forgedPayload = {
      ...originalPayload,
      operations: [],
    };

    const forged = {
      ...forgedPayload,
      digest: sha256(canonicalJson(forgedPayload)),
    };

    expect(() => stageEnvironmentApply(tree, root, forged, forged.digest, receiptPath)).toThrow();

    expect(tree.exists('/' + basePath)).toBe(false);
  });

  it('rejects mismatched filesystem and Tree snapshots', () => {
    const { root, tree } = fixture();

    const { prepared } = prepareEnvironmentPlan(tree, root, choices);

    writeFileSync(join(root, 'package.json'), '{"version":"2.0.0"}');

    expect(() =>
      stageEnvironmentApply(tree, root, prepared.plan, prepared.plan.digest, receiptPath),
    ).toThrow();
  });

  it('fails closed with an active formatter unless exact owned paths are protected', () => {
    const { root, tree } = fixture();
    const formatter = join(root, 'node_modules/prettier');
    mkdirSync(formatter, { recursive: true });
    writeFileSync(join(formatter, 'package.json'), '{"name":"prettier"}');
    const { prepared } = prepareEnvironmentPlan(tree, root, choices);
    const apply = () =>
      stageEnvironmentApply(tree, root, prepared.plan, prepared.plan.digest, receiptPath);
    expect(apply).toThrow(/Env byte-preserving operations/u);
    expect(tree.exists('/' + basePath)).toBe(false);
    expect(tree.exists('/' + receiptPath)).toBe(false);

    const ignore = '/angular.json\n/' + basePath + '\n/' + developmentPath + '\n';
    writeFileSync(join(root, '.prettierignore'), ignore + '!/angular.json\n');
    tree.create('/.prettierignore', ignore + '!/angular.json\n');
    expect(apply).toThrow(/Env byte-preserving operations/u);
    writeFileSync(join(root, '.prettierignore'), ignore);
    tree.overwrite('/.prettierignore', ignore);
    expect(apply().receipt).not.toBeNull();

    const oxfmt = join(root, 'node_modules/oxfmt');
    mkdirSync(oxfmt, { recursive: true });
    writeFileSync(join(oxfmt, 'package.json'), '{"name":"oxfmt"}');
    expect(apply).toThrow(/Oxfmt/u);
  });

  it('stages apply privately and reverses exact owned changes', () => {
    const { root, tree, workspace } = fixture();

    const { prepared } = prepareEnvironmentPlan(tree, root, choices);

    const applied = stageEnvironmentApply(
      tree,
      root,
      prepared.plan,
      prepared.plan.digest,
      receiptPath,
    );

    expect(tree.exists('/' + basePath)).toBe(false);
    expect(tree.exists('/' + receiptPath)).toBe(false);

    expect(readFileSync(join(root, 'angular.json'), 'utf8')).toBe(workspace);

    expect(applied.tree.exists('/' + basePath)).toBe(true);

    if (!applied.receipt) {
      throw new Error('Expected a mutation receipt.');
    }

    for (const path of ['angular.json', basePath, developmentPath, receiptPath]) {
      const bytes = applied.tree.read('/' + path);

      if (bytes === null) {
        throw new Error('Expected staged file.');
      }

      const destination = join(root, path);

      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, bytes);
    }

    const reverted = stageEnvironmentRevert(
      applied.tree,
      root,
      receiptPath,
      applied.receipt.digest,
    );

    expect(reverted.tree.exists('/' + basePath)).toBe(false);
    expect(reverted.tree.exists('/' + developmentPath)).toBe(false);

    expect(reverted.tree.read('/angular.json')?.toString('utf8')).toBe(workspace);

    expect(reverted.tree.exists('/' + receiptPath)).toBe(true);
    const markerPath = receiptPath + '.reverted.json';
    const markerBytes = reverted.tree.read('/' + markerPath);
    if (markerBytes === null) {
      throw new Error('Expected a reversal marker.');
    }

    const markerText = markerBytes.toString('utf8');
    expect(markerText.endsWith('\n')).toBe(true);
    expect(markerText.endsWith('\\n')).toBe(false);
    expect(JSON.parse(markerText)).toEqual({
      schemaVersion: 1,
      receiptDigest: applied.receipt.digest,
      state: 'reverted',
    });
    expect(applied.tree.exists('/' + basePath)).toBe(true);
  });
});
