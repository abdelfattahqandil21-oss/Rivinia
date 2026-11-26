import { analyzeBuildEligibility } from './build-eligibility.js';
import { inspectWorkspacePath } from './inspect-workspace-path.js';
import { parseWorkspaceDocument } from './parse-workspace-document.js';
import { selectApplications } from './select-applications.js';
import { workspaceFailure } from './workspace-diagnostics.js';
import { workspacePathsOverlap } from './workspace-path.js';
import type { WorkspaceDocument, WorkspaceFailure, WorkspaceProject } from './workspace.types.js';

interface ApplicationPaths {
  readonly name: string;
  readonly sourceRoot: string;
  readonly outputs: readonly string[];
}

export type WorkspaceDiscoveryResult =
  | {
      readonly ok: true;
      readonly document: WorkspaceDocument;
      readonly applications: readonly WorkspaceProject[];
    }
  | WorkspaceFailure;

export function discoverWorkspace(
  input: Uint8Array,
  workspaceRoot: string,
  selection?: readonly string[],
): WorkspaceDiscoveryResult {
  const parsed = parseWorkspaceDocument(input);

  if (!parsed.ok) {
    return parsed;
  }

  const selected = selectApplications(parsed.document, selection);

  if (!selected.ok) {
    return selected;
  }

  const selectedNames = new Set(selected.applications.map((application) => application.name));

  const paths: ApplicationPaths[] = [];

  for (const project of parsed.document.projects.values()) {
    if (project.projectType !== 'application') {
      continue;
    }

    const root = inspectWorkspacePath(workspaceRoot, project.root, {
      access: 'read',
      kind: 'directory',
      allowRoot: true,
    });

    if (!root.ok) {
      return root;
    }

    if (!project.sourceRoot) {
      return workspaceFailure(
        'ENV_WORKSPACE_PATH_UNAVAILABLE',
        'Application requires an explicit nonempty source root.',
      );
    }

    const source = inspectWorkspacePath(workspaceRoot, project.sourceRoot, {
      access: selectedNames.has(project.name) ? 'write' : 'read',
      kind: 'directory',
    });

    if (!source.ok) {
      return source;
    }

    if (!source.exists) {
      return workspaceFailure(
        'ENV_WORKSPACE_PATH_UNAVAILABLE',
        'Application source root does not exist.',
      );
    }

    const build = analyzeBuildEligibility(
      project.targets.get('build'),
      selectedNames.has(project.name),
    );

    if (!build.ok) {
      return build;
    }

    const outputs: string[] = [];

    for (const variant of build.variants) {
      const output = inspectWorkspacePath(workspaceRoot, variant.outputBase, {
        access: 'write',
        kind: 'directory',
      });

      if (!output.ok) {
        return output;
      }

      outputs.push(output.canonicalPath);
    }

    paths.push({
      name: project.name,
      sourceRoot: source.canonicalPath,
      outputs,
    });
  }

  for (const [index, first] of paths.entries()) {
    for (const second of paths.slice(index + 1)) {
      if (!selectedNames.has(first.name) && !selectedNames.has(second.name)) {
        continue;
      }

      if (workspacePathsOverlap(first.sourceRoot, second.sourceRoot)) {
        return workspaceFailure(
          'ENV_WORKSPACE_SOURCE_COLLISION',
          'Applications have overlapping source roots.',
        );
      }

      if (first.outputs.some((a) => second.outputs.some((b) => workspacePathsOverlap(a, b)))) {
        return workspaceFailure(
          'ENV_WORKSPACE_OUTPUT_COLLISION',
          'Applications have overlapping build output bases.',
        );
      }
    }
  }

  return {
    ok: true,
    document: parsed.document,
    applications: selected.applications,
  };
}
