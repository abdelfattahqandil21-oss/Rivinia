import { describe, expect, it } from 'vitest';

import { parseWorkspaceDocument } from '../../projects/env/schematics/workspace/parse-workspace-document.js';

import {
  createConventionalChoices,
  resolveProjectSelection,
} from '../../projects/env/schematics/commands/resolve-command-options.js';

function document() {
  const result = parseWorkspaceDocument(
    new TextEncoder().encode(
      JSON.stringify({
        version: 1,
        projects: {
          app: {
            projectType: 'application',
            root: '',
            sourceRoot: 'src',
          },
        },
      }),
    ),
  );

  if (!result.ok) {
    throw new Error('Expected valid workspace fixture.');
  }

  return result.document;
}

describe('ENV-SETUP-001: CLI project selection', () => {
  it('normalizes comma-separated project names', () => {
    expect(
      resolveProjectSelection({
        projects: ['admin,portal'],
      }),
    ).toEqual(['admin', 'portal']);
  });

  it('rejects conflicting project options', () => {
    expect(() =>
      resolveProjectSelection({
        project: 'admin',
        projects: ['portal'],
      }),
    ).toThrow();
  });

  it('rejects duplicate and empty project names', () => {
    expect(() =>
      resolveProjectSelection({
        projects: ['admin,admin'],
      }),
    ).toThrow();

    expect(() => resolveProjectSelection({ projects: [] })).toThrow();
  });
});

describe('ENV-SETUP-002: conventional environment choices', () => {
  it('uses the standard omitted environment selection', () => {
    const choices = createConventionalChoices(document(), {});

    const application = choices.applications[0];

    expect(application?.baseProduction).toBe(true);

    expect(application?.environments.map((environment) => environment.name)).toEqual([
      'development',
      'staging',
      'production',
    ]);
  });

  it('maps production to the common environment file', () => {
    const application = createConventionalChoices(document(), {}).applications[0];

    expect(
      application?.environments.find((environment) => environment.name === 'production')?.path,
    ).toBe(application?.basePath);
  });

  it('rejects explicitly empty environment selection', () => {
    expect(() => createConventionalChoices(document(), { environments: [] })).toThrow();
  });

  it('requires explicit mapping for custom environments', () => {
    expect(() => createConventionalChoices(document(), { environments: ['egypt'] })).toThrow();
  });
});

describe('ENV-SETUP-001: singular project option', () => {
  it('rejects multiple names through the singular option', () => {
    expect(() =>
      resolveProjectSelection({
        project: 'admin,portal',
      }),
    ).toThrow();
  });
});
