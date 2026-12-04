import { describe, expect, it } from 'vitest';

import { parseWorkspaceDocument } from '../../projects/env/schematics/workspace/parse-workspace-document.js';

import {
  createConventionalChoices,
  normalizeSchematicSelection,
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
  it('treats Angular CLI empty arrays as omitted while retaining supplied options', () => {
    const singular = normalizeSchematicSelection({
      project: 'app',
      projects: [],
      environments: [],
    });
    expect(resolveProjectSelection(singular)).toEqual(['app']);
    expect(
      createConventionalChoices(document(), singular).applications[0]?.environments,
    ).toHaveLength(3);

    const plural = normalizeSchematicSelection({ projects: ['app'], environments: ['production'] });
    expect(resolveProjectSelection(plural)).toEqual(['app']);
    expect(
      createConventionalChoices(document(), plural).applications[0]?.environments,
    ).toHaveLength(1);
  });

  it('normalizes explicit scalar installation lists without losing entries', () => {
    const selected = normalizeSchematicSelection({
      projectList: 'app',
      environmentList: 'development,production',
    });
    expect(resolveProjectSelection(selected)).toEqual(['app']);
    expect(createConventionalChoices(document(), selected).applications[0]?.environments).toEqual([
      {
        name: 'development',
        configuration: 'development',
        production: false,
        path: 'src/environments/environment.development.ts',
      },
      {
        name: 'production',
        configuration: 'production',
        production: true,
        path: 'src/environments/environment.ts',
      },
    ]);
    expect(() =>
      normalizeSchematicSelection({ environmentList: 'development,development' }),
    ).toThrow();
    expect(() => normalizeSchematicSelection({ environmentList: 'development,' })).toThrow();
    expect(() =>
      normalizeSchematicSelection({ environments: ['production'], environmentList: 'development' }),
    ).toThrow();
    expect(() => normalizeSchematicSelection({ projects: ['app'], projectList: 'app' })).toThrow();
    expect(() =>
      resolveProjectSelection(normalizeSchematicSelection({ project: 'app', projectList: 'app' })),
    ).toThrow();
  });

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
