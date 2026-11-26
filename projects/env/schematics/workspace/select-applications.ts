import { workspaceFailure } from './workspace-diagnostics.js';
import type {
  ApplicationSelectionResult,
  WorkspaceDocument,
  WorkspaceProject,
} from './workspace.types.js';

export function selectApplications(
  document: WorkspaceDocument,
  selection?: readonly string[],
): ApplicationSelectionResult {
  if (selection === undefined) {
    const applications = [...document.projects.values()].filter(
      (project) => project.projectType === 'application',
    );

    if (applications.length !== 1) {
      return workspaceFailure(
        'ENV_WORKSPACE_PROJECT_SELECTION_REQUIRED',
        'Select an existing application explicitly.',
      );
    }

    return { ok: true, applications };
  }

  if (selection.length === 0 || new Set(selection).size !== selection.length) {
    return workspaceFailure(
      'ENV_WORKSPACE_PROJECT_SELECTION_INVALID',
      'Application selection must be nonempty and unique.',
    );
  }

  const applications: WorkspaceProject[] = [];

  for (const name of selection) {
    const project = document.projects.get(name);

    if (!project || project.projectType !== 'application') {
      return workspaceFailure(
        'ENV_WORKSPACE_PROJECT_SELECTION_INVALID',
        'Selection contains an unknown or non-application project.',
      );
    }

    applications.push(project);
  }

  return { ok: true, applications };
}
