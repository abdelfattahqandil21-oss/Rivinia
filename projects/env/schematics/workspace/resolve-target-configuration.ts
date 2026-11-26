import { workspaceFailure } from './workspace-diagnostics.js';
import type { JsonObject, TargetConfigurationResult, WorkspaceTarget } from './workspace.types.js';

export function resolveTargetConfiguration(
  target: WorkspaceTarget,
  configurationNames?: readonly string[],
): TargetConfigurationResult {
  const names = configurationNames ?? target.defaultConfiguration?.split(',') ?? [];

  let options: JsonObject = { ...target.options };

  for (const name of names) {
    const configuration = target.configurations?.get(name);

    if (!name || configuration === undefined) {
      return workspaceFailure(
        'ENV_WORKSPACE_CONFIGURATION_INVALID',
        'Configuration stack contains an unknown or empty name.',
      );
    }

    options = { ...options, ...configuration };
  }

  return {
    ok: true,
    configurationNames: [...names],
    options,
  };
}
