import { inspectWorkspacePath } from '../workspace/inspect-workspace-path.js';
import { workspacePathsOverlap } from '../workspace/workspace-path.js';
import { requireCondition } from '../validation/validate-plan.js';

import type { JsonObject, JsonValue, WorkspaceDocument } from '../workspace/workspace.types.js';

function own(value: JsonObject, key: string): JsonValue | undefined {
  return Object.hasOwn(value, key) ? value[key] : undefined;
}

function isObject(value: JsonValue): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function verifyDirectory(root: string, destination: string, directory: string): void {
  requireCondition(
    !workspacePathsOverlap(destination, directory),
    'Metadata overlaps a declared asset or output directory.',
  );

  const inspected = inspectWorkspacePath(root, directory, {
    access: 'write',
    kind: 'directory',
  });

  requireCondition(
    inspected.ok && !workspacePathsOverlap(destination, inspected.canonicalPath),
    'Metadata directory isolation could not be verified.',
  );
}

export function verifyMetadataDestination(
  root: string,
  document: WorkspaceDocument,
  destination: string,
): void {
  for (const project of document.projects.values()) {
    const target = project.targets.get('build');

    if (!target) {
      continue;
    }

    const variants = [target.options ?? {}, ...[...(target.configurations?.values() ?? [])]];

    for (const options of variants) {
      const output = own(options, 'outputPath');

      if (output !== undefined) {
        const directory =
          typeof output === 'string' ? output : isObject(output) ? own(output, 'base') : undefined;

        requireCondition(
          typeof directory === 'string',
          'Metadata output isolation cannot be established.',
        );

        verifyDirectory(root, destination, directory);
      }

      const assets = own(options, 'assets');

      if (assets === undefined) {
        continue;
      }

      requireCondition(Array.isArray(assets), 'Unsupported asset configuration.');

      const entries: readonly JsonValue[] = assets;

      for (const asset of entries) {
        if (typeof asset === 'string') {
          requireCondition(
            !workspacePathsOverlap(destination, asset),
            'Metadata overlaps a declared asset.',
          );

          const directory = inspectWorkspacePath(root, asset, {
            access: 'write',
            kind: 'directory',
          });

          if (!directory.ok) {
            const file = inspectWorkspacePath(root, asset, {
              access: 'read',
              kind: 'file',
            });

            requireCondition(
              file.ok && !workspacePathsOverlap(destination, file.canonicalPath),
              'Asset path isolation could not be verified.',
            );
          }

          continue;
        }

        requireCondition(isObject(asset), 'Unsupported asset entry.');

        const input = own(asset, 'input');

        requireCondition(
          typeof input === 'string' && own(asset, 'followSymlinks') !== true,
          'Metadata asset isolation requires a safe explicit input.',
        );

        verifyDirectory(root, destination, input);
      }
    }
  }
}
