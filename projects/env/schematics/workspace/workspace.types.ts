export type JsonValue = null | boolean | number | string | readonly JsonValue[] | JsonObject;

export interface JsonObject {
  readonly [key: string]: JsonValue;
}

export type WorkspaceDiagnosticCode =
  | 'ENV_WORKSPACE_ENCODING_INVALID'
  | 'ENV_WORKSPACE_RESOURCE_LIMIT'
  | 'ENV_WORKSPACE_JSONC_INVALID'
  | 'ENV_WORKSPACE_DUPLICATE_KEY'
  | 'ENV_WORKSPACE_STRUCTURE_INVALID'
  | 'ENV_WORKSPACE_TARGET_CONTAINER_AMBIGUOUS'
  | 'ENV_WORKSPACE_PROJECT_SELECTION_REQUIRED'
  | 'ENV_WORKSPACE_PROJECT_SELECTION_INVALID'
  | 'ENV_WORKSPACE_CONFIGURATION_INVALID'
  | 'ENV_WORKSPACE_PATH_UNSAFE'
  | 'ENV_WORKSPACE_PATH_UNAVAILABLE'
  | 'ENV_WORKSPACE_BUILDER_UNSUPPORTED'
  | 'ENV_WORKSPACE_RENDER_MODE_UNSUPPORTED'
  | 'ENV_WORKSPACE_OUTPUT_UNRESOLVED'
  | 'ENV_WORKSPACE_OUTPUT_COLLISION'
  | 'ENV_WORKSPACE_SOURCE_COLLISION';

export interface WorkspaceDiagnostic {
  readonly code: WorkspaceDiagnosticCode;
  readonly severity: 'error';
  readonly blocking: true;
  readonly message: string;
  readonly offset?: number;
}

export interface WorkspaceTarget {
  readonly name: string;
  readonly builder: string;
  readonly options: JsonObject | undefined;
  readonly configurations: ReadonlyMap<string, JsonObject> | undefined;
  readonly defaultConfiguration: string | undefined;
}

export interface WorkspaceProject {
  readonly name: string;
  readonly projectType: 'application' | 'library';
  readonly root: string;
  readonly sourceRoot: string | undefined;
  readonly targetContainer: 'architect' | 'targets' | undefined;
  readonly targets: ReadonlyMap<string, WorkspaceTarget>;
}

export interface WorkspaceDocument {
  readonly version: 1;
  readonly sourceText: string;
  readonly sourceDigest: string;
  readonly projects: ReadonlyMap<string, WorkspaceProject>;
}

export interface WorkspaceFailure {
  readonly ok: false;
  readonly diagnostics: readonly WorkspaceDiagnostic[];
}

export type WorkspaceParseResult =
  | {
      readonly ok: true;
      readonly document: WorkspaceDocument;
      readonly diagnostics: readonly WorkspaceDiagnostic[];
    }
  | WorkspaceFailure;

export type ApplicationSelectionResult =
  | {
      readonly ok: true;
      readonly applications: readonly WorkspaceProject[];
    }
  | WorkspaceFailure;

export type TargetConfigurationResult =
  | {
      readonly ok: true;
      readonly configurationNames: readonly string[];
      readonly options: JsonObject;
    }
  | WorkspaceFailure;
