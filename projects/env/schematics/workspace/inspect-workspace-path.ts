import { lstatSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';

import { workspaceFailure } from './workspace-diagnostics.js';
import { foldWorkspacePath, validateWorkspacePath } from './workspace-path.js';
import type { WorkspaceFailure } from './workspace.types.js';

export interface WorkspacePathInspectionOptions {
  readonly access: 'read' | 'write';
  readonly kind: 'file' | 'directory';
  readonly allowRoot?: boolean;
}

export type WorkspacePathInspection =
  | {
      readonly ok: true;
      readonly exists: boolean;
      readonly canonicalPath: string;
    }
  | WorkspaceFailure;

function unsafe(): WorkspaceFailure {
  return workspaceFailure(
    'ENV_WORKSPACE_PATH_UNSAFE',
    'Workspace path has an unsafe alias, link or file type.',
  );
}

function unavailable(): WorkspaceFailure {
  return workspaceFailure(
    'ENV_WORKSPACE_PATH_UNAVAILABLE',
    'Required workspace path cannot be accessed safely.',
  );
}

function isContained(root: string, candidate: string): boolean {
  const difference = relative(root, candidate);

  return difference !== '..' && !difference.startsWith(`..${sep}`) && !isAbsolute(difference);
}

function portableRelative(root: string, candidate: string): string {
  return relative(root, candidate).split(sep).join('/');
}

export function inspectWorkspacePath(
  workspaceRoot: string,
  value: string,
  options: WorkspacePathInspectionOptions,
): WorkspacePathInspection {
  const validation = validateWorkspacePath(value, options.allowRoot ?? false);

  if (!validation.ok) {
    return validation;
  }

  try {
    const root = realpathSync(workspaceRoot);

    if (!statSync(root).isDirectory()) {
      return unsafe();
    }

    if (value === '') {
      if (options.kind !== 'directory') {
        return unsafe();
      }

      return {
        ok: true,
        exists: true,
        canonicalPath: '',
      };
    }

    const segments = value.split('/');
    let current = root;

    for (const [index, segment] of segments.entries()) {
      const matches = readdirSync(current).filter(
        (entry) => foldWorkspacePath(entry) === foldWorkspacePath(segment),
      );

      if (matches.length === 0) {
        if (options.access === 'read') {
          return unavailable();
        }

        const destination = join(current, ...segments.slice(index));

        if (!isContained(root, destination)) {
          return unsafe();
        }

        return {
          ok: true,
          exists: false,
          canonicalPath: portableRelative(root, destination),
        };
      }

      if (matches.length !== 1 || matches[0] !== segment) {
        return unsafe();
      }

      const candidate = join(current, segment);
      const metadata = lstatSync(candidate);

      if (
        options.access === 'write' &&
        (metadata.isSymbolicLink() || (metadata.isFile() && metadata.nlink > 1))
      ) {
        return unsafe();
      }

      const physical = realpathSync(candidate);

      if (!isContained(root, physical)) {
        return unsafe();
      }

      const canonical = validateWorkspacePath(portableRelative(root, physical), true);

      if (!canonical.ok) {
        return canonical;
      }

      const actual = statSync(physical);
      const last = index === segments.length - 1;

      if (!last && !actual.isDirectory()) {
        return unsafe();
      }

      if (
        last &&
        ((options.kind === 'directory' && !actual.isDirectory()) ||
          (options.kind === 'file' && !actual.isFile()))
      ) {
        return unsafe();
      }

      current = physical;
    }

    return {
      ok: true,
      exists: true,
      canonicalPath: portableRelative(root, current),
    };
  } catch (error) {
    if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
      return unavailable();
    }

    throw error;
  }
}
