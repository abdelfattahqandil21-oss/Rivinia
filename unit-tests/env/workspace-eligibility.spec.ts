import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { discoverWorkspace } from '../../projects/env/schematics/workspace/discover-workspace.js';
import { inspectWorkspacePath } from '../../projects/env/schematics/workspace/inspect-workspace-path.js';
import {
  validateWorkspacePath,
  workspacePathsOverlap,
} from '../../projects/env/schematics/workspace/workspace-path.js';

const fixtures: string[] = [];

function createFixture(): string {
  const root = mkdtempSync(join(tmpdir(), 'rivinia-env-'));
  fixtures.push(root);
  mkdirSync(join(root, 'apps/admin/src'), { recursive: true });
  mkdirSync(join(root, 'apps/portal/src'), { recursive: true });

  return root;
}

afterEach(() => {
  for (const fixture of fixtures.splice(0)) {
    rmSync(fixture, { recursive: true, force: true });
  }
});

function application(name: string, outputPath: string, overrides: Record<string, unknown> = {}) {
  return {
    projectType: 'application',
    root: `apps/${name}`,
    sourceRoot: `apps/${name}/src`,
    architect: {
      build: {
        builder: '@angular/build:application',
        options: { outputPath, ...overrides },
      },
    },
  };
}

function workspace(projects: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({ version: 1, projects }));
}

describe('ENV-SAFE-003: portable workspace paths', () => {
  it('rejects nonportable and escaping paths', () => {
    for (const value of [
      '../outside',
      '/absolute',
      'C:/outside',
      'C:relative',
      '\\\\server\\share',
      'src/../environment.ts',
      'src//environment.ts',
      'src/CON.ts',
      'src/file.',
      'src/file ',
      'src/NUL',
      'src/file\u0000.ts',
    ]) {
      expect(validateWorkspacePath(value).ok).toBe(false);
    }
  });

  it('accepts a canonical relative path', () => {
    expect(validateWorkspacePath('src/environments/environment.ts').ok).toBe(true);
  });

  it('identifies overlapping paths without prefix false positives', () => {
    expect(workspacePathsOverlap('dist/app', 'DIST/app/sub')).toBe(true);
    expect(workspacePathsOverlap('dist/app', 'dist/app2')).toBe(false);
  });

  it('rejects case aliases', () => {
    const root = createFixture();
    writeFileSync(join(root, 'Example.ts'), '');

    expect(
      inspectWorkspacePath(root, 'example.ts', {
        access: 'write',
        kind: 'file',
      }).ok,
    ).toBe(false);
  });

  it('accepts safe absent write destinations', () => {
    const root = createFixture();

    expect(
      inspectWorkspacePath(root, 'new/environment.ts', {
        access: 'write',
        kind: 'file',
      }),
    ).toEqual({
      ok: true,
      exists: false,
      canonicalPath: 'new/environment.ts',
    });
  });

  it('allows contained reads but rejects linked writes', () => {
    const root = createFixture();

    mkdirSync(join(root, 'actual'));
    writeFileSync(join(root, 'actual/value.ts'), '');
    symlinkSync(join(root, 'actual'), join(root, 'linked'), 'junction');

    expect(
      inspectWorkspacePath(root, 'linked/value.ts', {
        access: 'read',
        kind: 'file',
      }).ok,
    ).toBe(true);

    expect(
      inspectWorkspacePath(root, 'linked/value.ts', {
        access: 'write',
        kind: 'file',
      }).ok,
    ).toBe(false);
  });

  it('rejects external link traversal', () => {
    const root = createFixture();
    const external = createFixture();

    writeFileSync(join(external, 'value.ts'), '');

    symlinkSync(external, join(root, 'external'), 'junction');

    expect(
      inspectWorkspacePath(root, 'external/value.ts', {
        access: 'read',
        kind: 'file',
      }).ok,
    ).toBe(false);
  });
});

describe('ENV-SETUP-001: discovery eligibility', () => {
  it('accepts explicitly selected independent applications', () => {
    const root = createFixture();

    const result = discoverWorkspace(
      workspace({
        admin: application('admin', 'dist/admin'),
        portal: application('portal', 'dist/portal'),
      }),
      root,
      ['admin', 'portal'],
    );

    expect(result.ok).toBe(true);
  });

  it('rejects overlapping outputs of another application', () => {
    const root = createFixture();

    const result = discoverWorkspace(
      workspace({
        admin: application('admin', 'dist/shared'),
        portal: application('portal', 'dist/shared/portal'),
      }),
      root,
      ['admin'],
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.diagnostics[0]?.code).toBe('ENV_WORKSPACE_OUTPUT_COLLISION');
    }
  });

  it('rejects overlapping source roots', () => {
    const root = createFixture();

    const result = discoverWorkspace(
      workspace({
        admin: application('admin', 'dist/admin'),
        portal: {
          ...application('portal', 'dist/portal'),
          sourceRoot: 'apps/admin/src',
        },
      }),
      root,
      ['admin', 'portal'],
    );

    expect(result.ok).toBe(false);

    if (!result.ok) {
      expect(result.diagnostics[0]?.code).toBe('ENV_WORKSPACE_SOURCE_COLLISION');
    }
  });

  it('rejects unverified rendering configurations', () => {
    const root = createFixture();

    for (const options of [
      { ssr: true },
      { prerender: true },
      { server: 'src/main.server.ts' },
      { outputMode: 'static' },
      { appShell: true },
    ]) {
      const result = discoverWorkspace(
        workspace({
          admin: application('admin', 'dist/admin', options),
        }),
        root,
      );

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.diagnostics[0]?.code).toBe('ENV_WORKSPACE_RENDER_MODE_UNSUPPORTED');
      }
    }
  });
});
