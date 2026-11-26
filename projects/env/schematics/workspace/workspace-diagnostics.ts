import type {
  WorkspaceDiagnostic,
  WorkspaceDiagnosticCode,
  WorkspaceFailure,
} from './workspace.types.js';

export function createWorkspaceDiagnostic(
  code: WorkspaceDiagnosticCode,
  message: string,
  offset?: number,
): WorkspaceDiagnostic {
  return {
    code,
    severity: 'error',
    blocking: true,
    message,
    ...(offset === undefined ? {} : { offset }),
  };
}

export function workspaceFailure(
  code: WorkspaceDiagnosticCode,
  message: string,
  offset?: number,
): WorkspaceFailure {
  return {
    ok: false,
    diagnostics: [createWorkspaceDiagnostic(code, message, offset)],
  };
}
