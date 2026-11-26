import { createScanner, parseTree, type Node as JsonNode, type ParseError } from 'jsonc-parser';

import { requireCondition } from './validate-plan.js';

function verifyUniqueKeys(node: JsonNode): void {
  if (node.type === 'object') {
    const keys = new Set<string>();

    for (const property of node.children ?? []) {
      const key: unknown = property.children?.[0]?.value;

      requireCondition(
        typeof key === 'string' && !keys.has(key),
        'Duplicate or invalid metadata property.',
      );

      keys.add(key);
    }
  }

  for (const child of node.children ?? []) {
    verifyUniqueKeys(child);
  }
}

export function readMetadataJson(bytes: Uint8Array, maximumBytes: number): unknown {
  requireCondition(bytes.byteLength <= maximumBytes, 'Metadata exceeds the supported byte limit.');

  const text = new TextDecoder('utf-8', {
    fatal: true,
  }).decode(bytes);

  const scanner = createScanner(text, true);
  let depth = 0;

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
      depth += 1;

      requireCondition(depth <= 64, 'Metadata nesting exceeds the supported limit.');
    } else if (token === '}' || token === ']') {
      depth -= 1;

      requireCondition(depth >= 0, 'Invalid metadata nesting.');
    }
  }

  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Invalid metadata JSON.');
  }

  const errors: ParseError[] = [];

  const root = parseTree(text, errors, {
    allowTrailingComma: false,
    disallowComments: true,
  });

  requireCondition(root !== undefined && errors.length === 0, 'Invalid metadata JSON.');

  verifyUniqueKeys(root);

  return value;
}
