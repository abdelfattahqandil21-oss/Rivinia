import { findNodeAtLocation, parseTree, type ParseError } from 'jsonc-parser';

export function insertJsoncMember(
  source: string,
  path: readonly string[],
  kind: 'object' | 'array',
  member: string,
): string | undefined {
  const bom = source.startsWith('\uFEFF') ? '\uFEFF' : '';
  const text = source.slice(bom.length);

  const errors: ParseError[] = [];

  const root = parseTree(text, errors, {
    allowTrailingComma: true,
    disallowComments: false,
  });

  if (!root || errors.length !== 0) {
    return undefined;
  }

  const container = findNodeAtLocation(root, [...path]);

  if (!container || container.type !== kind) {
    return undefined;
  }

  const last = container.children?.at(-1);
  const close = container.offset + container.length - 1;

  const insertion = last ? last.offset + last.length : container.offset + 1;

  const tail = text.slice(insertion, close);

  if (!(last ? /^\s*,?\s*$/u : /^\s*$/u).test(tail)) {
    return undefined;
  }

  let separator = last ? ', ' : '';

  if (last) {
    const lineStart = text.lastIndexOf('\n', last.offset - 1) + 1;
    const indentation = text.slice(lineStart, last.offset);

    if (/^[ \t]*$/u.test(indentation)) {
      const eol = text.includes('\r\n') ? '\r\n' : '\n';
      separator = ',' + eol + indentation;
    }
  }

  return bom + text.slice(0, insertion) + separator + member + text.slice(insertion);
}
