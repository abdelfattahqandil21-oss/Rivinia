import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { parseWorkspaceDocument } from '../../projects/env/schematics/workspace/parse-workspace-document.js';
import { selectApplications } from '../../projects/env/schematics/workspace/select-applications.js';
import { resolveTargetConfiguration } from '../../projects/env/schematics/workspace/resolve-target-configuration.js';

const encode = (source: string): Uint8Array => new TextEncoder().encode(source);

function parse(source: string) {
  return parseWorkspaceDocument(encode(source));
}

function requireDocument(source: string) {
  const result = parse(source);

  if (!result.ok) {
    throw new Error('Expected valid workspace fixture.');
  }

  return result.document;
}

function diagnostic(source: string) {
  const result = parse(source);

  if (result.ok) {
    throw new Error('Expected invalid workspace fixture.');
  }

  return result.diagnostics[0]?.code;
}

describe('ENV-SETUP-001: workspace inventory and selection', () => {
  const source = JSON.stringify({
    version: 1,
    projects: {
      admin: { projectType: 'application', root: 'apps/admin' },
      portal: { projectType: 'application', root: 'apps/portal' },
      shared: { projectType: 'library', root: 'libs/shared' },
    },
  });

  it('inventories applications and libraries', () => {
    const document = requireDocument(source);

    expect([...document.projects.keys()]).toEqual(['admin', 'portal', 'shared']);
  });

  it('requires selection in a multi-application workspace', () => {
    expect(selectApplications(requireDocument(source)).ok).toBe(false);
  });

  it('preserves explicit application selection order', () => {
    const result = selectApplications(requireDocument(source), ['portal', 'admin']);

    expect(result.ok && result.applications.map((app) => app.name)).toEqual(['portal', 'admin']);
  });

  it('rejects empty, duplicate, library and unknown selections', () => {
    const document = requireDocument(source);

    for (const selection of [[], ['admin', 'admin'], ['shared'], ['unknown']]) {
      expect(selectApplications(document, selection).ok).toBe(false);
    }
  });

  it('infers one application without using the first project', () => {
    const document = requireDocument(
      '{"version":1,"projects":{"lib":{"projectType":"library","root":"lib"},"app":{"projectType":"application","root":""}}}',
    );

    const result = selectApplications(document);

    expect(result.ok && result.applications[0]?.name).toBe('app');
  });

  it('allows an empty inventory but does not select an application', () => {
    const document = requireDocument('{"version":1,"projects":{}}');

    expect(document.projects.size).toBe(0);
    expect(selectApplications(document).ok).toBe(false);
  });

  it('preserves missing and empty source roots', () => {
    const document = requireDocument(
      '{"version":1,"projects":{"a":{"projectType":"application","root":""},"b":{"projectType":"library","root":"","sourceRoot":""}}}',
    );

    expect(document.projects.get('a')?.sourceRoot).toBeUndefined();
    expect(document.projects.get('b')?.sourceRoot).toBe('');
  });

  it('inventories an unsupported builder without admitting mutation', () => {
    const document = requireDocument(
      '{"version":1,"projects":{"a":{"projectType":"application","root":"","targets":{"build":{"builder":"custom:build"}}}}}',
    );

    expect(document.projects.get('a')?.targets.get('build')?.builder).toBe('custom:build');
  });
});

describe('ENV-SAFE-001: source preservation', () => {
  it('preserves BOM, comments, trailing commas and original byte evidence', () => {
    const text = '\uFEFF{\r\n // retained\r\n "version":1,"projects":{},\r\n}';
    const input = encode(text);
    const original = input.slice();

    const result = parseWorkspaceDocument(input);

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.document.sourceText).toBe(text);
      expect(result.document.sourceDigest).toBe(
        createHash('sha256').update(original).digest('hex'),
      );
    }

    expect(input).toEqual(original);
  });

  it('rejects malformed UTF-8', () => {
    expect(parseWorkspaceDocument(new Uint8Array([0xff])).ok).toBe(false);
  });
});

describe('ENV-SAFE-003: strict input validation', () => {
  it('rejects malformed JSONC', () => {
    expect(diagnostic('{"version":1,')).toBe('ENV_WORKSPACE_JSONC_INVALID');
  });

  it('rejects equivalent escaped duplicate keys', () => {
    expect(diagnostic('{"version":1,"\\u0076ersion":1,"projects":{}}')).toBe(
      'ENV_WORKSPACE_DUPLICATE_KEY',
    );
  });

  it('rejects nested duplicate keys', () => {
    expect(diagnostic('{"version":1,"projects":{},"x":{"a":1,"a":2}}')).toBe(
      'ENV_WORKSPACE_DUPLICATE_KEY',
    );
  });

  it('rejects ambiguous target containers', () => {
    expect(
      diagnostic(
        '{"version":1,"projects":{"a":{"projectType":"application","root":"","architect":{},"targets":{}}}}',
      ),
    ).toBe('ENV_WORKSPACE_TARGET_CONTAINER_AMBIGUOUS');
  });

  it('rejects malformed admitted workspace structure', () => {
    for (const source of [
      '{"version":2,"projects":{}}',
      '{"version":1,"projects":[]}',
      '{"version":1,"projects":{"a":null}}',
      '{"version":1,"projects":{"a":{"projectType":"unknown","root":""}}}',
      '{"version":1,"projects":{"a":{"projectType":"application"}}}',
      '{"version":1,"projects":{"a":{"projectType":"application","root":"","architect":{"build":{"builder":"test:build","options":[]}}}}}',
    ]) {
      expect(diagnostic(source)).toBe('ENV_WORKSPACE_STRUCTURE_INVALID');
    }
  });

  it('does not mistake inherited keys for declared projects', () => {
    const document = requireDocument('{"version":1,"projects":{}}');

    expect(document.projects.has('constructor')).toBe(false);
    expect(selectApplications(document, ['toString']).ok).toBe(false);
  });

  it('bounds input size before decoding', () => {
    expect(parseWorkspaceDocument(new Uint8Array(4 * 1024 * 1024 + 1)).ok).toBe(false);
  });

  it('bounds recursive JSON nesting', () => {
    const source =
      '{"version":1,"projects":{},"extra":' + '['.repeat(65) + '0' + ']'.repeat(65) + '}';

    expect(diagnostic(source)).toBe('ENV_WORKSPACE_RESOURCE_LIMIT');
  });

  it('bounds workspace project count', () => {
    const projects = Object.fromEntries(
      Array.from({ length: 257 }, (_, index) => [
        `app-${String(index)}`,
        { projectType: 'application', root: '' },
      ]),
    );

    expect(diagnostic(JSON.stringify({ version: 1, projects }))).toBe(
      'ENV_WORKSPACE_RESOURCE_LIMIT',
    );
  });

  it('does not expose private property values in diagnostics', () => {
    const result = parse(
      '{"version":1,"projects":{"a":{"projectType":"private-secret-value","root":""}}}',
    );

    expect(JSON.stringify(result)).not.toContain('private-secret-value');
  });
});

describe('ENV-SAFE-003: effective configuration resolution', () => {
  const document = requireDocument(
    JSON.stringify({
      version: 1,
      projects: {
        app: {
          projectType: 'application',
          root: '',
          architect: {
            build: {
              builder: '@angular/build:application',
              defaultConfiguration: 'production',
              options: { optimization: false },
              configurations: {
                production: {
                  optimization: true,
                  fileReplacements: ['production'],
                  outputPath: { base: 'dist/prod', browser: 'client' },
                },
                egypt: {
                  fileReplacements: ['egypt'],
                  outputPath: { base: 'dist/egypt' },
                },
              },
            },
          },
        },
      },
    }),
  );

  const target = document.projects.get('app')?.targets.get('build');

  if (!target) {
    throw new Error('Missing build fixture.');
  }

  it('applies the default configuration when omitted', () => {
    const result = resolveTargetConfiguration(target);

    expect(result.ok && result.options['optimization']).toBe(true);
  });

  it('replaces arrays and objects instead of recursively merging', () => {
    const result = resolveTargetConfiguration(target, ['production', 'egypt']);

    expect(result.ok && result.options).toEqual({
      optimization: true,
      fileReplacements: ['egypt'],
      outputPath: { base: 'dist/egypt' },
    });
  });

  it('preserves base options for an explicit empty stack', () => {
    const result = resolveTargetConfiguration(target, []);

    expect(result.ok && result.options).toEqual({
      optimization: false,
    });
  });

  it('rejects missing configuration names', () => {
    expect(resolveTargetConfiguration(target, ['unknown']).ok).toBe(false);
  });
});
