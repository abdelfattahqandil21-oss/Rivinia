import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Tree } from '@angular-devkit/schematics';

import { discoverWorkspace } from '../workspace/discover-workspace.js';
import { inspectWorkspacePath } from '../workspace/inspect-workspace-path.js';
import { workspacePathsOverlap } from '../workspace/workspace-path.js';

import { requireCondition, requirePath } from '../validation/validate-plan.js';

import type { EnvironmentPlanChoices } from '../planning/environment-plan.types.js';

import type { WorkspaceDocument } from '../workspace/workspace.types.js';

export function readVerifiedSnapshot(
  tree: Tree,
  root: string,
  path: string,
  maximumBytes: number,
  access: 'read' | 'write',
): Uint8Array | null {
  requirePath(path);

  const writable = inspectWorkspacePath(root, path, {
    access: 'write',
    kind: 'file',
  });

  const inspected =
    !writable.ok && access === 'read'
      ? inspectWorkspacePath(root, path, {
          access: 'read',
          kind: 'file',
        })
      : writable;

  requireCondition(inspected.ok, 'Workspace file path cannot be verified safely.');

  if (!inspected.exists) {
    requireCondition(tree.read('/' + path) === null, 'Filesystem and Tree absence do not agree.');

    return null;
  }

  const physicalPath = join(root, inspected.canonicalPath);

  requireCondition(
    statSync(physicalPath).size <= maximumBytes,
    'Workspace input exceeds the supported size.',
  );

  const diskBytes = readFileSync(physicalPath);
  const treeBytes = tree.read('/' + path);

  requireCondition(
    diskBytes.byteLength <= maximumBytes && treeBytes !== null && diskBytes.equals(treeBytes),
    'Filesystem and Tree input bytes do not agree.',
  );

  return new Uint8Array(diskBytes);
}

export function requireDiscovery(
  input: Uint8Array,
  root: string,
  choices: EnvironmentPlanChoices,
): WorkspaceDocument {
  const result = discoverWorkspace(
    input,
    root,
    choices.applications.map((app) => app.project),
  );

  if (!result.ok) {
    const code = result.diagnostics[0]?.code ?? 'ENV_WORKSPACE_STRUCTURE_INVALID';

    throw new Error('Workspace discovery blocked: ' + code);
  }

  return result.document;
}

export function captureEnvironmentSnapshots(
  tree: Tree,
  root: string,
  choices: EnvironmentPlanChoices,
  includeManifests = false,
): Map<string, Uint8Array | null> {
  const snapshots = new Map<string, Uint8Array | null>();

  function capture(
    path: string,
    maximumBytes: number,
    access: 'read' | 'write',
  ): Uint8Array | null {
    const value = readVerifiedSnapshot(tree, root, path, maximumBytes, access);

    snapshots.set(path, value);

    return value;
  }

  const workspace = capture('angular.json', 4 * 1024 * 1024, 'write');

  requireCondition(workspace !== null, 'Workspace document does not exist.');

  const document = requireDiscovery(workspace, root, choices);

  for (const mapping of choices.applications) {
    const project = document.projects.get(mapping.project);

    requireCondition(
      project !== undefined && project.sourceRoot !== undefined && project.sourceRoot.length > 0,
      'Application source root is unavailable.',
    );

    const paths = new Set([mapping.basePath, ...mapping.environments.map((item) => item.path)]);

    let allAbsent = true;

    for (const path of paths) {
      requireCondition(
        path.startsWith(project.sourceRoot + '/') &&
          path.endsWith('.ts') &&
          !path.endsWith('.d.ts'),
        'Environment input is outside its admitted source boundary.',
      );

      const value = capture(path, 1024 * 1024, 'write');

      if (value !== null) {
        allAbsent = false;
      }
    }

    if (allAbsent || includeManifests) {
      const manifestPath = project.root ? project.root + '/package.json' : 'package.json';

      capture(manifestPath, 1024 * 1024, 'read');

      if (manifestPath !== 'package.json') {
        capture('package.json', 1024 * 1024, 'read');
      }
    }
  }

  return snapshots;
}

export function requireMetadataPath(path: string, document?: WorkspaceDocument): void {
  requirePath(path);

  requireCondition(
    path.startsWith('.rivinia/env/') && path.endsWith('.json'),
    'Metadata must use a JSON path under .rivinia/env/.',
  );

  if (document) {
    for (const project of document.projects.values()) {
      if (project.sourceRoot !== undefined) {
        requireCondition(
          !workspacePathsOverlap(path, project.sourceRoot),
          'Metadata overlaps a project source root.',
        );
      }
    }
  }
}
