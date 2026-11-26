import { describe, expect, it } from 'vitest';

import { analyzeEnvironmentSource } from '../../projects/env/schematics/analysis/analyze-environment-source.js';
import { createEnvironmentPlan } from '../../projects/env/schematics/planning/create-environment-plan.js';
import { insertJsoncMember } from '../../projects/env/schematics/planning/insert-jsonc-member.js';
import { canonicalJson } from '../../projects/env/schematics/planning/plan-integrity.js';
import type { EnvironmentPlanChoices } from '../../projects/env/schematics/planning/environment-plan.types.js';

const encode = (value: string): Uint8Array => new TextEncoder().encode(value);

const basePath = 'src/environments/environment.ts';
const developmentPath = 'src/environments/environment.development.ts';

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

function snapshots(): Map<string, Uint8Array | null> {
  return new Map([
    [
      'angular.json',
      encode(
        JSON.stringify({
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
        }),
      ),
    ],
    ['package.json', encode('{"version":"1.2.3"}')],
    [basePath, null],
    [developmentPath, null],
  ]);
}

describe('ENV-SAFE-001: source analysis', () => {
  it('reads a literal environment without executing imports', () => {
    const result = analyzeEnvironmentSource(
      encode("import './not-executed'; export const environment = { production: true } as const;"),
    );

    expect(result).toEqual({ ok: true, production: true });
  });

  it('rejects unsupported source shapes', () => {
    for (const source of [
      'export const environment = { ...other, production: true };',
      'export const environment = { production: getFlag() };',
      'export const environment = { production: true, production: false };',
      'export const environment = { production: };',
    ]) {
      expect(analyzeEnvironmentSource(encode(source)).ok).toBe(false);
    }
  });

  it('preserves existing JSONC text outside an insertion', () => {
    const original = '{\n  "a": 1\n}\n';

    const updated = insertJsoncMember(original, [], 'object', '"b": 2');

    expect(updated).toBe('{\n  "a": 1,\n  "b": 2\n}\n');
  });

  it('rejects ambiguous trailing comments', () => {
    expect(
      insertJsoncMember('{\n  "a": 1 // original comment\n}', [], 'object', '"b": 2'),
    ).toBeUndefined();
  });
});

describe('ENV-SAFE-002: deterministic and idempotent planning', () => {
  it('produces a deterministic create-only plan', () => {
    const first = createEnvironmentPlan(snapshots(), choices);
    const second = createEnvironmentPlan(snapshots(), choices);

    expect(first.ok).toBe(true);
    expect(second).toEqual(first);

    if (!first.ok) {
      throw new Error('Expected a valid plan.');
    }

    expect(first.prepared.plan.operations).toHaveLength(3);

    expect(first.prepared.plan.inputs).toHaveLength(4);

    expect(JSON.stringify(first.prepared.plan)).not.toContain('export const environment');

    expect(JSON.stringify(first.prepared.plan)).not.toContain('1.2.3');
  });

  it('plans no additional changes after the desired state exists', () => {
    const input = snapshots();
    const first = createEnvironmentPlan(input, choices);

    if (!first.ok) {
      throw new Error('Expected a valid plan.');
    }

    for (const change of first.prepared.changes) {
      input.set(change.operation.path, change.content);
    }

    const second = createEnvironmentPlan(input, choices);

    expect(second.ok).toBe(true);

    if (second.ok) {
      expect(second.prepared.plan.operations).toEqual([]);
    }
  });

  it('does not mutate captured input snapshots', () => {
    const input = snapshots();
    const original = input.get('angular.json')?.slice();

    createEnvironmentPlan(input, choices);

    expect(input.get('angular.json')).toEqual(original);
    expect(input.get(basePath)).toBeNull();
    expect(input.get(developmentPath)).toBeNull();
  });
});

describe('ENV-SAFE-003: planning conflicts', () => {
  it('rejects missing snapshot evidence', () => {
    const input = snapshots();

    input.delete(developmentPath);

    expect(createEnvironmentPlan(input, choices).ok).toBe(false);
  });

  it('rejects mixed existing and missing environment files', () => {
    const input = snapshots();

    input.set(basePath, encode('export const environment = { production: true };'));

    expect(createEnvironmentPlan(input, choices).ok).toBe(false);
  });

  it('does not rewrite incompatible existing sources', () => {
    const input = snapshots();

    input.set(basePath, encode('export const environment = { production: false };'));

    input.set(developmentPath, encode('export const environment = { production: false };'));

    expect(createEnvironmentPlan(input, choices).ok).toBe(false);
  });
});

describe('ENV-SAFE-004: canonical serialization', () => {
  it('sorts object keys without changing array order', () => {
    expect(canonicalJson({ z: 1, a: [{ z: 2, a: 3 }, 0] })).toBe('{"a":[{"a":3,"z":2},0],"z":1}');
  });
});

describe('ENV-SAFE-003: manifest integrity', () => {
  it('rejects duplicate version declarations', () => {
    const input = snapshots();

    input.set('package.json', encode('{"version":"1.0.0","version":"2.0.0"}'));

    expect(createEnvironmentPlan(input, choices).ok).toBe(false);
  });
});
