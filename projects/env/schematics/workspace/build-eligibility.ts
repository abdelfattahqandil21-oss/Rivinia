import { resolveTargetConfiguration } from './resolve-target-configuration.js';
import { workspaceFailure } from './workspace-diagnostics.js';
import { validateWorkspacePath } from './workspace-path.js';
import type {
  JsonObject,
  JsonValue,
  WorkspaceFailure,
  WorkspaceTarget,
} from './workspace.types.js';

export interface BuildVariant {
  readonly configurationNames: readonly string[];
  readonly outputBase: string;
}

export type BuildEligibilityResult =
  | {
      readonly ok: true;
      readonly variants: readonly BuildVariant[];
    }
  | WorkspaceFailure;

function own(object: JsonObject, key: string): JsonValue | undefined {
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

function isObject(value: JsonValue | undefined): value is JsonObject {
  return (
    value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
  );
}

function unsupportedRenderMode(options: JsonObject): boolean {
  return ['server', 'ssr', 'prerender', 'appShell', 'outputMode'].some((key) => {
    const value = own(options, key);

    return value !== undefined && value !== false;
  });
}

function readOutputBase(options: JsonObject): string | undefined {
  const value = own(options, 'outputPath');

  if (typeof value === 'string') {
    return value;
  }

  if (isObject(value)) {
    const base = own(value, 'base');

    if (typeof base === 'string') {
      return base;
    }
  }

  return undefined;
}

export function analyzeBuildEligibility(
  target: WorkspaceTarget | undefined,
  requireMutationEligibility: boolean,
): BuildEligibilityResult {
  if (!target) {
    return workspaceFailure(
      'ENV_WORKSPACE_OUTPUT_UNRESOLVED',
      'Application build target is missing.',
    );
  }

  if (
    target.builder !== '@angular/build:application' &&
    (requireMutationEligibility ||
      ![
        '@angular-devkit/build-angular:application',
        '@angular-devkit/build-angular:browser',
        '@angular-devkit/build-angular:browser-esbuild',
      ].includes(target.builder))
  ) {
    return workspaceFailure(
      'ENV_WORKSPACE_BUILDER_UNSUPPORTED',
      'Application builder lacks verified discovery support.',
    );
  }

  const stacks: (readonly string[] | undefined)[] = [
    [],
    undefined,
    ...[...(target.configurations?.keys() ?? [])].map((name) => [name]),
  ];

  const variants: BuildVariant[] = [];

  for (const stack of stacks) {
    const resolved = resolveTargetConfiguration(target, stack);

    if (!resolved.ok) {
      return resolved;
    }

    if (requireMutationEligibility && unsupportedRenderMode(resolved.options)) {
      return workspaceFailure(
        'ENV_WORKSPACE_RENDER_MODE_UNSUPPORTED',
        'Application uses an unverified rendering configuration.',
      );
    }

    const outputBase = readOutputBase(resolved.options);

    if (outputBase === undefined) {
      return workspaceFailure(
        'ENV_WORKSPACE_OUTPUT_UNRESOLVED',
        'Effective application output base is not explicit.',
      );
    }

    const path = validateWorkspacePath(outputBase);

    if (!path.ok) {
      return path;
    }

    variants.push({
      configurationNames: resolved.configurationNames,
      outputBase: path.path,
    });
  }

  return { ok: true, variants };
}
