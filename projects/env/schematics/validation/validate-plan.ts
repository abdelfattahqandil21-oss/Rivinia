import { validateWorkspacePath } from '../workspace/workspace-path.js';
import { canonicalJson, sha256 } from '../planning/plan-integrity.js';

import type {
  ApplicationEnvironmentMapping,
  EnvironmentMapping,
  EnvironmentPlan,
  EnvironmentPlanChoices,
  EnvironmentPlanOperation,
  EnvironmentPlanPayload,
  InputFingerprint,
} from '../planning/environment-plan.types.js';

export function requireCondition(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function requireRecord(value: unknown, keys: readonly string[]): Record<string, unknown> {
  requireCondition(isRecord(value), 'Expected a JSON object.');

  requireCondition(
    Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key)),
    'Unexpected JSON object structure.',
  );

  return value;
}

function requireArray(value: unknown, maximum: number): readonly unknown[] {
  requireCondition(
    Array.isArray(value) && value.length <= maximum,
    'Invalid or excessive JSON array.',
  );

  return value;
}

function requireString(value: unknown, maximum = 1024): string {
  requireCondition(
    typeof value === 'string' && value.length > 0 && value.length <= maximum,
    'Invalid string field.',
  );

  return value;
}

function requireBoolean(value: unknown): boolean {
  requireCondition(typeof value === 'boolean', 'Invalid boolean field.');

  return value;
}

export function requirePath(value: unknown): string {
  const path = requireString(value);

  requireCondition(validateWorkspacePath(path).ok, 'Unsafe workspace-relative path.');

  return path;
}

export function requireDigest(value: unknown): string {
  const digest = requireString(value, 64);

  requireCondition(/^[a-f0-9]{64}$/u.test(digest), 'Invalid SHA-256 digest.');

  return digest;
}

function readFingerprint(value: unknown): InputFingerprint {
  const record = requireRecord(value, ['path', 'sha256']);

  return {
    path: requirePath(record['path']),
    sha256: record['sha256'] === null ? null : requireDigest(record['sha256']),
  };
}

function readMapping(value: unknown): EnvironmentMapping {
  const record = requireRecord(value, ['name', 'configuration', 'path', 'production']);

  return {
    name: requireString(record['name'], 32),
    configuration: requireString(record['configuration'], 128),
    path: requirePath(record['path']),
    production: requireBoolean(record['production']),
  };
}

function readApplication(value: unknown): ApplicationEnvironmentMapping {
  const record = requireRecord(value, ['project', 'basePath', 'baseProduction', 'environments']);

  const environments = requireArray(record['environments'], 64).map(readMapping);

  requireCondition(environments.length > 0, 'Environment selection must not be empty.');

  return {
    project: requireString(record['project'], 128),
    basePath: requirePath(record['basePath']),
    baseProduction: requireBoolean(record['baseProduction']),
    environments,
  };
}

export function validateEnvironmentChoices(value: unknown): EnvironmentPlanChoices {
  const record = requireRecord(value, ['applications']);

  const applications = requireArray(record['applications'], 16).map(readApplication);

  requireCondition(
    applications.length > 0 &&
      applications.reduce((count, app) => count + app.environments.length, 0) <= 64,
    'Invalid application or environment selection size.',
  );

  return { applications };
}

function readOperation(value: unknown): EnvironmentPlanOperation {
  const record = requireRecord(value, ['kind', 'path', 'before', 'after']);

  const kind = record['kind'];
  const path = requirePath(record['path']);
  const after = requireDigest(record['after']);

  if (kind === 'create-environment') {
    requireCondition(
      record['before'] === null && path.endsWith('.ts') && !path.endsWith('.d.ts'),
      'Invalid environment creation operation.',
    );

    return { kind, path, before: null, after };
  }

  requireCondition(
    kind === 'edit-workspace' && path === 'angular.json',
    'Unsupported mutation operation.',
  );

  return {
    kind,
    path,
    before: requireDigest(record['before']),
    after,
  };
}

export function validateEnvironmentPlan(value: unknown, reviewedDigest: string): EnvironmentPlan {
  const record = requireRecord(value, [
    'schemaVersion',
    'toolVersion',
    'choices',
    'inputs',
    'operations',
    'digest',
  ]);

  requireCondition(
    record['schemaVersion'] === 1 && record['toolVersion'] === '2.0.0-alpha.2',
    'Unsupported plan version.',
  );

  const inputs = requireArray(record['inputs'], 128).map(readFingerprint);

  const operations = requireArray(record['operations'], 81).map(readOperation);

  requireCondition(
    new Set(inputs.map((input) => input.path)).size === inputs.length &&
      new Set(operations.map((operation) => operation.path)).size === operations.length,
    'Duplicate plan paths.',
  );

  const payload: EnvironmentPlanPayload = {
    schemaVersion: 1,
    toolVersion: '2.0.0-alpha.2',
    choices: validateEnvironmentChoices(record['choices']),
    inputs,
    operations,
  };

  const digest = requireDigest(record['digest']);

  requireCondition(
    digest === requireDigest(reviewedDigest) && digest === sha256(canonicalJson(payload)),
    'Plan digest does not match reviewed content.',
  );

  return { ...payload, digest };
}
