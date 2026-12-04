import { selectApplications } from '../workspace/select-applications.js';
import { validateWorkspacePath } from '../workspace/workspace-path.js';
import { requireCondition } from '../validation/validate-plan.js';

import type { WorkspaceDocument } from '../workspace/workspace.types.js';

import type { EnvironmentPlanChoices } from '../planning/environment-plan.types.js';

export interface SelectionOptions {
  readonly project?: string;
  readonly projects?: readonly string[];
  readonly environments?: readonly string[];
  readonly mappingFile?: string;
  readonly projectList?: string;
  readonly environmentList?: string;
}

// Angular CLI supplies an empty array for omitted repeatable options.
export function normalizeSchematicSelection(options: SelectionOptions): SelectionOptions {
  const { projects, environments, projectList, environmentList, ...rest } = options;

  requireCondition(
    projectList === undefined || !projects?.length,
    'Use projects or projectList, not both.',
  );
  requireCondition(
    environmentList === undefined || !environments?.length,
    'Use environments or environmentList, not both.',
  );

  return {
    ...rest,
    ...(projectList !== undefined
      ? { projects: normalizeList([projectList]) }
      : projects?.length
        ? { projects }
        : {}),
    ...(environmentList !== undefined
      ? { environments: normalizeList([environmentList]) }
      : environments?.length
        ? { environments }
        : {}),
  };
}

function normalizeList(values: readonly string[]): readonly string[] {
  const result = values.flatMap((value) => value.split(',').map((part) => part.trim()));

  requireCondition(
    result.length > 0 &&
      result.every((value) => value.length > 0) &&
      new Set(result).size === result.length,
    'Selection must contain unique nonempty values.',
  );

  return result;
}

export function resolveProjectSelection(options: SelectionOptions): readonly string[] | undefined {
  requireCondition(
    options.project === undefined || options.projects === undefined,
    'Use project or projects, not both.',
  );

  if (options.project !== undefined) {
    requireCondition(
      options.project.length > 0 &&
        options.project.trim() === options.project &&
        !options.project.includes(','),
      'The project option accepts exactly one project.',
    );

    return [options.project];
  }

  return options.projects === undefined ? undefined : normalizeList(options.projects);
}

function productionFlag(name: string): boolean {
  switch (name) {
    case 'production':
    case 'staging':
      return true;

    case 'development':
    case 'debug':
      return false;

    default:
      throw new Error('Custom environments require an explicit mapping file.');
  }
}

export function createConventionalChoices(
  document: WorkspaceDocument,
  options: SelectionOptions,
): EnvironmentPlanChoices {
  const selected = selectApplications(document, resolveProjectSelection(options));

  requireCondition(selected.ok, 'Select one or more existing application projects.');

  const names = normalizeList(options.environments ?? ['development', 'staging', 'production']);

  for (const name of names) {
    productionFlag(name);
  }

  const baseProduction = names.includes('production');

  return {
    applications: selected.applications.map((project) => {
      const sourceRoot = project.sourceRoot;

      requireCondition(
        sourceRoot !== undefined && validateWorkspacePath(sourceRoot).ok,
        'Application source root is not available.',
      );

      const directory = sourceRoot + '/environments';
      const basePath = directory + '/environment.ts';

      return {
        project: project.name,
        basePath,
        baseProduction,
        environments: names.map((name) => ({
          name,
          configuration: name,
          production: productionFlag(name),
          path: name === 'production' ? basePath : directory + '/environment.' + name + '.ts',
        })),
      };
    }),
  };
}
