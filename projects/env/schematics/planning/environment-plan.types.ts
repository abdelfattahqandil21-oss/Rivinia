import type { WorkspaceFailure } from '../workspace/workspace.types.js';

export interface EnvironmentMapping {
  readonly name: string;
  readonly configuration: string;
  readonly path: string;
  readonly production: boolean;
}

export interface ApplicationEnvironmentMapping {
  readonly project: string;
  readonly basePath: string;
  readonly baseProduction: boolean;
  readonly environments: readonly EnvironmentMapping[];
}

export interface EnvironmentPlanChoices {
  readonly applications: readonly ApplicationEnvironmentMapping[];
}

export interface InputFingerprint {
  readonly path: string;
  readonly sha256: string | null;
}

export interface EnvironmentPlanOperation {
  readonly kind: 'create-environment' | 'edit-workspace';
  readonly path: string;
  readonly before: string | null;
  readonly after: string;
}

export interface EnvironmentPlanPayload {
  readonly schemaVersion: 1;
  readonly toolVersion: '2.0.0-alpha.2';
  readonly choices: EnvironmentPlanChoices;
  readonly inputs: readonly InputFingerprint[];
  readonly operations: readonly EnvironmentPlanOperation[];
}

export interface EnvironmentPlan extends EnvironmentPlanPayload {
  readonly digest: string;
}

export interface PreparedEnvironmentChange {
  readonly operation: EnvironmentPlanOperation;
  readonly content: Uint8Array;
}

export interface PreparedEnvironmentPlan {
  readonly plan: EnvironmentPlan;
  readonly changes: readonly PreparedEnvironmentChange[];
}

export type PlanningDiagnosticCode =
  | 'ENV_PLAN_INPUT_INVALID'
  | 'ENV_PLAN_MAPPING_CONFLICT'
  | 'ENV_PLAN_SOURCE_UNSUPPORTED'
  | 'ENV_PLAN_JSONC_UNSAFE'
  | 'ENV_PLAN_RESOURCE_LIMIT';

export interface PlanningFailure {
  readonly ok: false;
  readonly diagnostics: readonly {
    readonly code: PlanningDiagnosticCode;
    readonly severity: 'error';
    readonly blocking: true;
    readonly message: string;
  }[];
}

export type EnvironmentPlanningResult =
  | {
      readonly ok: true;
      readonly prepared: PreparedEnvironmentPlan;
    }
  | WorkspaceFailure
  | PlanningFailure;
