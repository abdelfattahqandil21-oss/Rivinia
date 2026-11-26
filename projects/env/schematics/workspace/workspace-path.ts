import { workspaceFailure } from './workspace-diagnostics.js';
import type { WorkspaceFailure } from './workspace.types.js';

export type WorkspacePathResult = { readonly ok: true; readonly path: string } | WorkspaceFailure;

function containsControlCharacter(value: string): boolean {
  for (const character of value) {
    const code = character.codePointAt(0);

    if (code !== undefined && (code < 32 || code === 127)) {
      return true;
    }
  }

  return false;
}

export function validateWorkspacePath(value: string, allowRoot = false): WorkspacePathResult {
  if (allowRoot && value === '') {
    return { ok: true, path: value };
  }

  const segments = value.split('/');

  const unsafe = segments.some((segment) => {
    const device = segment.split('.')[0]?.toUpperCase();

    return (
      !segment ||
      segment === '.' ||
      segment === '..' ||
      segment.endsWith('.') ||
      segment.endsWith(' ') ||
      segment.normalize('NFC') !== segment ||
      /[<>:"\\|?*]/u.test(segment) ||
      containsControlCharacter(segment) ||
      /^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])$/u.test(device ?? '')
    );
  });

  if (unsafe) {
    return workspaceFailure(
      'ENV_WORKSPACE_PATH_UNSAFE',
      'Workspace path is not portable or canonical.',
    );
  }

  return { ok: true, path: value };
}

export function foldWorkspacePath(value: string): string {
  return value.normalize('NFC').toLowerCase();
}

export function workspacePathsOverlap(first: string, second: string): boolean {
  const a = foldWorkspacePath(first);
  const b = foldWorkspacePath(second);

  return a === '' || b === '' || a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}
