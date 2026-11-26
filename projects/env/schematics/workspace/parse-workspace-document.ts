import { createHash } from 'node:crypto';
import { createScanner, parseTree, type Node as JsonNode, type ParseError } from 'jsonc-parser';

import { createWorkspaceDiagnostic } from './workspace-diagnostics.js';
import type {
  JsonObject,
  JsonValue,
  WorkspaceDiagnostic,
  WorkspaceDiagnosticCode,
  WorkspaceParseResult,
  WorkspaceProject,
  WorkspaceTarget,
} from './workspace.types.js';

const MAX_WORKSPACE_BYTES = 4 * 1024 * 1024;
const MAX_PROJECTS = 256;
const MAX_JSON_DEPTH = 64;

class WorkspaceInputError extends Error {
  constructor(readonly diagnostic: WorkspaceDiagnostic) {
    super(diagnostic.message);
  }
}

function reject(code: WorkspaceDiagnosticCode, message: string, offset?: number): never {
  throw new WorkspaceInputError(createWorkspaceDiagnostic(code, message, offset));
}

function rejectStructure(message: string): never {
  return reject('ENV_WORKSPACE_STRUCTURE_INVALID', message);
}

function assertBoundedNesting(text: string, offsetShift: number): void {
  const scanner = createScanner(text, true);
  const containers: ('{' | '[')[] = [];

  for (;;) {
    scanner.scan();

    const offset = scanner.getTokenOffset();

    if (offset === text.length) {
      break;
    }

    if (scanner.getTokenLength() !== 1) {
      continue;
    }

    const token = text.charAt(offset);

    if (token === '{' || token === '[') {
      containers.push(token);

      if (containers.length > MAX_JSON_DEPTH) {
        reject(
          'ENV_WORKSPACE_RESOURCE_LIMIT',
          'Workspace JSON nesting exceeds the supported limit.',
          offset + offsetShift,
        );
      }
    } else if (token === '}' || token === ']') {
      const expected = token === '}' ? '{' : '[';

      if (containers.pop() !== expected) {
        reject(
          'ENV_WORKSPACE_JSONC_INVALID',
          'Workspace contains mismatched JSON containers.',
          offset + offsetShift,
        );
      }
    }
  }
}

function readJsonNode(node: JsonNode, offsetShift: number): JsonValue {
  switch (node.type) {
    case 'object': {
      const entries = new Map<string, JsonValue>();

      for (const property of node.children ?? []) {
        const keyNode = property.children?.[0];
        const valueNode = property.children?.[1];
        const key: unknown = keyNode?.value;

        if (typeof key !== 'string' || !valueNode) {
          rejectStructure('Invalid JSON object property.');
        }

        if (entries.has(key)) {
          reject(
            'ENV_WORKSPACE_DUPLICATE_KEY',
            'Workspace contains a duplicate object property.',
            (keyNode?.offset ?? property.offset) + offsetShift,
          );
        }

        entries.set(key, readJsonNode(valueNode, offsetShift));
      }

      return Object.fromEntries(entries);
    }

    case 'array':
      return (node.children ?? []).map((child) => readJsonNode(child, offsetShift));

    case 'string':
    case 'number':
    case 'boolean':
    case 'null': {
      const value: unknown = node.value;

      if (
        value === null ||
        typeof value === 'string' ||
        typeof value === 'boolean' ||
        (typeof value === 'number' && Number.isFinite(value))
      ) {
        return value;
      }

      return rejectStructure('Unsupported JSON scalar value.');
    }

    default:
      return rejectStructure('Unexpected JSON syntax node.');
  }
}

function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return (
    value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
  );
}

function requireObject(value: JsonValue | undefined, message: string): JsonObject {
  if (!isJsonObject(value)) {
    rejectStructure(message);
  }

  return value;
}

function readOwn(object: JsonObject, key: string): JsonValue | undefined {
  return Object.hasOwn(object, key) ? object[key] : undefined;
}

function readOptionalString(
  object: JsonObject,
  key: string,
  allowEmpty: boolean,
): string | undefined {
  const value = readOwn(object, key);

  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string' || (!allowEmpty && value.length === 0)) {
    return rejectStructure('Invalid workspace string field.');
  }

  return value;
}

function readTarget(name: string, value: JsonValue): WorkspaceTarget {
  const target = requireObject(value, 'Workspace target must be an object.');

  const builder = readOptionalString(target, 'builder', false);

  if (builder === undefined) {
    rejectStructure('Workspace target requires a builder.');
  }

  const rawOptions = readOwn(target, 'options');

  const options =
    rawOptions === undefined
      ? undefined
      : requireObject(rawOptions, 'Target options must be an object.');

  const rawConfigurations = readOwn(target, 'configurations');

  let configurations: Map<string, JsonObject> | undefined;

  if (rawConfigurations !== undefined) {
    const declared = requireObject(rawConfigurations, 'Target configurations must be an object.');

    configurations = new Map();

    for (const [configurationName, configuration] of Object.entries(declared)) {
      configurations.set(
        configurationName,
        requireObject(configuration, 'Named configuration must be an option object.'),
      );
    }
  }

  return {
    name,
    builder,
    options,
    configurations,
    defaultConfiguration: readOptionalString(target, 'defaultConfiguration', false),
  };
}

function readProject(name: string, value: JsonValue): WorkspaceProject {
  const project = requireObject(value, 'Workspace project must be an object.');

  const projectType = readOwn(project, 'projectType');

  if (projectType !== 'application' && projectType !== 'library') {
    rejectStructure('Unsupported or missing project type.');
  }

  const root = readOptionalString(project, 'root', true);

  if (root === undefined) {
    rejectStructure('Workspace project requires a root.');
  }

  const hasArchitect = Object.hasOwn(project, 'architect');
  const hasTargets = Object.hasOwn(project, 'targets');

  if (hasArchitect && hasTargets) {
    reject(
      'ENV_WORKSPACE_TARGET_CONTAINER_AMBIGUOUS',
      'A project cannot declare both architect and targets.',
    );
  }

  const targetContainer = hasArchitect ? 'architect' : hasTargets ? 'targets' : undefined;

  const targets = new Map<string, WorkspaceTarget>();

  if (targetContainer !== undefined) {
    const declared = requireObject(
      readOwn(project, targetContainer),
      'Project target container must be an object.',
    );

    for (const [targetName, target] of Object.entries(declared)) {
      targets.set(targetName, readTarget(targetName, target));
    }
  }

  return {
    name,
    projectType,
    root,
    sourceRoot: readOptionalString(project, 'sourceRoot', true),
    targetContainer,
    targets,
  };
}

export function parseWorkspaceDocument(input: Uint8Array): WorkspaceParseResult {
  try {
    if (input.byteLength > MAX_WORKSPACE_BYTES) {
      reject('ENV_WORKSPACE_RESOURCE_LIMIT', 'Workspace exceeds the supported byte limit.');
    }

    let sourceText: string;

    try {
      sourceText = new TextDecoder('utf-8', {
        fatal: true,
        ignoreBOM: true,
      }).decode(input);
    } catch (error) {
      if (!(error instanceof TypeError)) {
        throw error;
      }

      return reject('ENV_WORKSPACE_ENCODING_INVALID', 'Workspace is not valid UTF-8.');
    }

    const offsetShift = sourceText.startsWith('\uFEFF') ? 1 : 0;
    const text = sourceText.slice(offsetShift);

    assertBoundedNesting(text, offsetShift);

    const errors: ParseError[] = [];

    const tree = parseTree(text, errors, {
      allowTrailingComma: true,
      disallowComments: false,
    });

    const firstError = errors[0];

    if (firstError || !tree) {
      reject(
        'ENV_WORKSPACE_JSONC_INVALID',
        'Workspace contains invalid JSONC.',
        firstError === undefined ? undefined : firstError.offset + offsetShift,
      );
    }

    const workspace = requireObject(
      readJsonNode(tree, offsetShift),
      'Workspace root must be an object.',
    );

    if (readOwn(workspace, 'version') !== 1) {
      rejectStructure('Unsupported workspace version.');
    }

    const declaredProjects = requireObject(
      readOwn(workspace, 'projects'),
      'Workspace requires a projects object.',
    );

    const projectEntries = Object.entries(declaredProjects);

    if (projectEntries.length > MAX_PROJECTS) {
      reject('ENV_WORKSPACE_RESOURCE_LIMIT', 'Workspace exceeds the supported project count.');
    }

    const projects = new Map<string, WorkspaceProject>();

    for (const [name, project] of projectEntries) {
      projects.set(name, readProject(name, project));
    }

    return {
      ok: true,
      document: {
        version: 1,
        sourceText,
        sourceDigest: createHash('sha256').update(input).digest('hex'),
        projects,
      },
      diagnostics: [],
    };
  } catch (error) {
    if (error instanceof WorkspaceInputError) {
      return {
        ok: false,
        diagnostics: [error.diagnostic],
      };
    }

    throw error;
  }
}
