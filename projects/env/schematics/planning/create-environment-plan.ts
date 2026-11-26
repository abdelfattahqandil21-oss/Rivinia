import { readMetadataJson } from '../validation/read-metadata-json.js';
import { analyzeEnvironmentSource } from '../analysis/analyze-environment-source.js';
import { parseWorkspaceDocument } from '../workspace/parse-workspace-document.js';
import { selectApplications } from '../workspace/select-applications.js';
import { resolveTargetConfiguration } from '../workspace/resolve-target-configuration.js';
import { foldWorkspacePath, validateWorkspacePath } from '../workspace/workspace-path.js';

import { insertJsoncMember } from './insert-jsonc-member.js';
import { canonicalJson, compareCodeUnits, sha256 } from './plan-integrity.js';

import type { JsonObject, JsonValue } from '../workspace/workspace.types.js';

import type {
  EnvironmentPlanChoices,
  EnvironmentPlanningResult,
  EnvironmentPlanPayload,
  InputFingerprint,
  PlanningDiagnosticCode,
  PreparedEnvironmentChange,
} from './environment-plan.types.js';

class PlanningInputError extends Error {
  constructor(
    readonly code: PlanningDiagnosticCode,
    message: string,
  ) {
    super(message);
  }
}

function reject(code: PlanningDiagnosticCode, message: string): never {
  throw new PlanningInputError(code, message);
}

function invalid(message: string): never {
  return reject('ENV_PLAN_INPUT_INVALID', message);
}

function conflict(message: string): never {
  return reject('ENV_PLAN_MAPPING_CONFLICT', message);
}

function own(object: JsonObject, key: string): JsonValue | undefined {
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

function isObject(value: JsonValue): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readReplacements(options: JsonObject): readonly JsonObject[] {
  const value = own(options, 'fileReplacements');

  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    return conflict('Invalid effective file replacement list.');
  }

  const entries: readonly JsonValue[] = value;

  return entries.map((entry) => {
    if (!isObject(entry) || Object.keys(entry).length !== 2) {
      return conflict('Unsupported file replacement structure.');
    }

    const replace = own(entry, 'replace');
    const withPath = own(entry, 'with');

    if (
      typeof replace !== 'string' ||
      typeof withPath !== 'string' ||
      !validateWorkspacePath(replace).ok ||
      !validateWorkspacePath(withPath).ok
    ) {
      return conflict('Unsafe effective file replacement path.');
    }

    return entry;
  });
}

function renderEnvironment(production: boolean, version: string): Uint8Array {
  return new TextEncoder().encode(
    [
      'export const environment = {',
      '  production: ' + String(production) + ',',
      '  version: ' + JSON.stringify(version) + ',',
      '};',
      '',
    ].join('\n'),
  );
}

function readVersion(input: Uint8Array | null): string | undefined {
  if (input === null) {
    return undefined;
  }

  if (input.byteLength > 1024 * 1024) {
    return invalid('Application manifest exceeds the supported limit.');
  }

  let value: unknown;

  try {
    value = readMetadataJson(input, 1024 * 1024);
  } catch {
    return invalid('Application manifest is not valid JSON.');
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return invalid('Application manifest must be an object.');
  }

  if (!Object.hasOwn(value, 'version')) {
    return undefined;
  }

  if (
    !('version' in value) ||
    typeof value.version !== 'string' ||
    value.version.length === 0 ||
    value.version.length > 128
  ) {
    return invalid('Application manifest version is invalid.');
  }

  return value.version;
}

function validEnvironmentName(name: string): boolean {
  return (
    /^[a-z][a-z0-9-]{0,31}$/u.test(name) &&
    !['constructor', 'prototype', 'default', 'all'].includes(name)
  );
}

function validConfigurationName(name: string): boolean {
  return (
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u.test(name) && !['constructor', 'prototype'].includes(name)
  );
}

export function createEnvironmentPlan(
  snapshots: ReadonlyMap<string, Uint8Array | null>,
  choices: EnvironmentPlanChoices,
): EnvironmentPlanningResult {
  const fingerprints = new Map<string, InputFingerprint>();
  const changes: PreparedEnvironmentChange[] = [];
  const ownedPaths = new Set<string>();

  function read(path: string): Uint8Array | null {
    if (!validateWorkspacePath(path).ok || !snapshots.has(path)) {
      return invalid('Required safe snapshot evidence is missing.');
    }

    const value = snapshots.get(path);

    if (value === undefined) {
      return invalid('Snapshot state is invalid.');
    }

    fingerprints.set(path, {
      path,
      sha256: value === null ? null : sha256(value),
    });

    return value;
  }

  function insert(
    source: string,
    path: readonly string[],
    kind: 'object' | 'array',
    member: string,
  ): string {
    const updated = insertJsoncMember(source, path, kind, member);

    if (updated === undefined) {
      return reject(
        'ENV_PLAN_JSONC_UNSAFE',
        'Cannot preserve the workspace text using a bounded insertion.',
      );
    }

    return updated;
  }

  try {
    if (
      choices.applications.length === 0 ||
      choices.applications.length > 16 ||
      choices.applications.reduce((count, app) => count + app.environments.length, 0) > 64
    ) {
      return reject(
        'ENV_PLAN_RESOURCE_LIMIT',
        'Application or environment selection exceeds the planning boundary.',
      );
    }

    const original = read('angular.json');

    if (original === null) {
      return invalid('Workspace document is missing.');
    }

    const parsed = parseWorkspaceDocument(original);

    if (!parsed.ok) {
      return parsed;
    }

    const selected = selectApplications(
      parsed.document,
      choices.applications.map((mapping) => mapping.project),
    );

    if (!selected.ok) {
      return selected;
    }

    let workspaceText = parsed.document.sourceText;

    for (const mapping of choices.applications) {
      const project = parsed.document.projects.get(mapping.project);

      if (
        !project?.sourceRoot ||
        !project.targetContainer ||
        !validateWorkspacePath(project.root, true).ok ||
        !validateWorkspacePath(project.sourceRoot).ok
      ) {
        return conflict('Application requires verified workspace metadata.');
      }

      const sourceRoot = project.sourceRoot;

      const target = project.targets.get('build');

      if (target?.builder !== '@angular/build:application') {
        return conflict('Application builder is not admitted.');
      }

      const names = new Set<string>();
      const configurations = new Set<string>();
      const files = new Map<string, boolean>();

      function registerFile(path: string, production: boolean): void {
        if (
          !validateWorkspacePath(path).ok ||
          !path.startsWith(sourceRoot + '/') ||
          !path.endsWith('.ts') ||
          path.endsWith('.d.ts')
        ) {
          return conflict('Environment source path is outside its admitted root.');
        }

        const previous = files.get(path);

        if (previous !== undefined) {
          if (previous !== production) {
            return conflict('Shared environment path has inconsistent semantics.');
          }

          return;
        }

        const folded = foldWorkspacePath(path);

        if (ownedPaths.has(folded)) {
          return conflict('Environment paths have conflicting ownership or aliases.');
        }

        ownedPaths.add(folded);
        files.set(path, production);
      }

      registerFile(mapping.basePath, mapping.baseProduction);

      if (mapping.environments.length === 0) {
        return invalid('Environment selection must be explicit and nonempty.');
      }

      for (const environment of mapping.environments) {
        if (
          !validEnvironmentName(environment.name) ||
          !validConfigurationName(environment.configuration) ||
          names.has(environment.name) ||
          configurations.has(environment.configuration)
        ) {
          return conflict('Environment or configuration selection is invalid.');
        }

        names.add(environment.name);
        configurations.add(environment.configuration);

        registerFile(environment.path, environment.production);
      }

      if (
        target.defaultConfiguration !== undefined &&
        !configurations.has(target.defaultConfiguration)
      ) {
        return conflict('Default build configuration requires an explicit mapping.');
      }

      const sources = [...files].map(([path, production]) => ({
        path,
        production,
        content: read(path),
      }));

      const greenfield = sources.every((source) => source.content === null);

      if (!greenfield && sources.some((source) => source.content === null)) {
        return conflict('Mixed existing and missing sources require template approval.');
      }

      if (greenfield) {
        const manifestPath = project.root ? project.root + '/package.json' : 'package.json';

        const version =
          readVersion(read(manifestPath)) ??
          (manifestPath === 'package.json' ? undefined : readVersion(read('package.json'))) ??
          '0.0.0';

        for (const source of sources) {
          const content = renderEnvironment(source.production, version);

          changes.push({
            operation: {
              kind: 'create-environment',
              path: source.path,
              before: null,
              after: sha256(content),
            },
            content,
          });
        }
      } else {
        for (const source of sources) {
          if (source.content === null) {
            return invalid('Existing environment snapshot is missing.');
          }

          const analysis = analyzeEnvironmentSource(source.content);

          if (!analysis.ok || analysis.production !== source.production) {
            return reject(
              'ENV_PLAN_SOURCE_UNSUPPORTED',
              'Existing environment shape or production semantics are unsupported.',
            );
          }
        }
      }

      const targetPath = ['projects', project.name, project.targetContainer, 'build'];

      for (const environment of mapping.environments) {
        const configuration = target.configurations?.get(environment.configuration);

        if (!configuration && !greenfield) {
          return conflict('Missing existing configuration requires explicit approval.');
        }

        const resolved = resolveTargetConfiguration(
          target,
          configuration ? [environment.configuration] : [],
        );

        if (!resolved.ok) {
          return resolved;
        }

        const replacements = readReplacements(resolved.options);

        const matches = replacements.filter(
          (entry) =>
            typeof entry['replace'] === 'string' &&
            foldWorkspacePath(entry['replace']) === foldWorkspacePath(mapping.basePath),
        );

        const needsReplacement = environment.path !== mapping.basePath;

        if (
          matches.length > 1 ||
          (matches.length === 1 &&
            (!needsReplacement ||
              matches[0]?.['replace'] !== mapping.basePath ||
              matches[0]['with'] !== environment.path))
        ) {
          return conflict('Existing file replacement conflicts with the mapping.');
        }

        const replacement = {
          replace: mapping.basePath,
          with: environment.path,
        };

        const shouldAppend = needsReplacement && matches.length === 0;

        const nextReplacements = shouldAppend ? [...replacements, replacement] : replacements;

        const configurationPath = [...targetPath, 'configurations', environment.configuration];

        if (!configuration) {
          const config = shouldAppend ? { fileReplacements: nextReplacements } : {};

          const current = parseWorkspaceDocument(new TextEncoder().encode(workspaceText));

          if (!current.ok) {
            return current;
          }

          const currentTarget = current.document.projects.get(project.name)?.targets.get('build');

          if (currentTarget?.configurations === undefined) {
            workspaceText = insert(
              workspaceText,
              targetPath,
              'object',
              '"configurations": ' +
                JSON.stringify({
                  [environment.configuration]: config,
                }),
            );
          } else {
            workspaceText = insert(
              workspaceText,
              [...targetPath, 'configurations'],
              'object',
              JSON.stringify(environment.configuration) + ': ' + JSON.stringify(config),
            );
          }
        } else if (shouldAppend) {
          if (own(configuration, 'fileReplacements') !== undefined) {
            workspaceText = insert(
              workspaceText,
              [...configurationPath, 'fileReplacements'],
              'array',
              JSON.stringify(replacement),
            );
          } else {
            workspaceText = insert(
              workspaceText,
              configurationPath,
              'object',
              '"fileReplacements": ' + JSON.stringify(nextReplacements),
            );
          }
        }

        const verified = parseWorkspaceDocument(new TextEncoder().encode(workspaceText));

        if (!verified.ok) {
          return verified;
        }

        const verifiedTarget = verified.document.projects.get(project.name)?.targets.get('build');

        if (!verifiedTarget) {
          return invalid('Planned build target could not be verified.');
        }

        const effective = resolveTargetConfiguration(verifiedTarget, [environment.configuration]);

        if (!effective.ok) {
          return effective;
        }

        if (
          canonicalJson(readReplacements(effective.options)) !== canonicalJson(nextReplacements)
        ) {
          return reject(
            'ENV_PLAN_JSONC_UNSAFE',
            'Planned replacement postcondition could not be verified.',
          );
        }
      }
    }

    if (workspaceText !== parsed.document.sourceText) {
      const content = new TextEncoder().encode(workspaceText);

      changes.push({
        operation: {
          kind: 'edit-workspace',
          path: 'angular.json',
          before: sha256(original),
          after: sha256(content),
        },
        content,
      });
    }

    changes.sort((a, b) => compareCodeUnits(a.operation.path, b.operation.path));

    const payload: EnvironmentPlanPayload = {
      schemaVersion: 1,
      toolVersion: '2.0.0-alpha.2',
      choices,
      inputs: [...fingerprints.values()].sort((a, b) => compareCodeUnits(a.path, b.path)),
      operations: changes.map((change) => change.operation),
    };

    return {
      ok: true,
      prepared: {
        plan: {
          ...payload,
          digest: sha256(canonicalJson(payload)),
        },
        changes,
      },
    };
  } catch (error) {
    if (error instanceof PlanningInputError) {
      return {
        ok: false,
        diagnostics: [
          {
            code: error.code,
            severity: 'error',
            blocking: true,
            message: error.message,
          },
        ],
      };
    }

    throw error;
  }
}
