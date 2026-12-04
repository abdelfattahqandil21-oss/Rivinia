import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { Tree } from '@angular-devkit/schematics';

import { readVerifiedSnapshot } from './capture-environment-snapshots.js';
import { requireCondition } from '../validation/validate-plan.js';

function formatterInstalled(root: string, name: string): boolean {
  const resolveFromWorkspace = createRequire(join(root, 'package.json')).resolve;

  try {
    resolveFromWorkspace(name + '/package.json');
    return true;
  } catch (error) {
    if (error instanceof Error && 'code' in error) {
      if (error.code === 'MODULE_NOT_FOUND') return false;
      if (error.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED') return true;
    }
    throw error;
  }
}

// Angular CLI can format changed files after the Tree has been committed.
// Never execute or modify a consumer's formatter configuration. Require explicit
// literal, root-anchored Prettier exclusions for byte-owned files instead.
export function requireBytePreservingFormatterBoundary(
  tree: Tree,
  root: string,
  paths: readonly string[],
): void {
  if (paths.length === 0) return;

  requireCondition(
    !formatterInstalled(root, 'oxfmt'),
    'Env byte-preserving operations do not yet support Oxfmt workspaces.',
  );

  if (!formatterInstalled(root, 'prettier')) return;

  const bytes = readVerifiedSnapshot(tree, root, '.prettierignore', 256 * 1024, 'read');
  const lines =
    bytes === null ? [] : new TextDecoder('utf-8', { fatal: true }).decode(bytes).split(/\r?\n/u);
  // Only accept rules following the final negation. Do not try to emulate
  // arbitrary gitignore glob semantics, or accept broad exclusions as evidence.
  const lastNegation = lines.reduce(
    (last, line, index) => (line.trimStart().startsWith('!') ? index : last),
    -1,
  );
  const exactRules = new Set(lines.slice(lastNegation + 1));
  const missing = paths.filter(
    (path) => !/^[a-zA-Z0-9._/-]+$/u.test(path) || !exactRules.has('/' + path),
  );

  requireCondition(
    missing.length === 0,
    'Env byte-preserving operations require explicit root-anchored .prettierignore rules for: ' +
      missing.join(', '),
  );
}
