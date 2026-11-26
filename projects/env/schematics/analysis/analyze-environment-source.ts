import ts from 'typescript';

export type EnvironmentSourceAnalysis =
  | {
      readonly ok: true;
      readonly production: boolean;
    }
  | {
      readonly ok: false;
      readonly reason: 'encoding' | 'size' | 'syntax' | 'unsupported-shape';
    };

function unwrap(expression: ts.Expression): ts.Expression {
  let current = expression;

  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }

  return current;
}

export function analyzeEnvironmentSource(input: Uint8Array): EnvironmentSourceAnalysis {
  if (input.byteLength > 1024 * 1024) {
    return { ok: false, reason: 'size' };
  }

  let text: string;

  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(input);
  } catch (error) {
    if (!(error instanceof TypeError)) {
      throw error;
    }

    return { ok: false, reason: 'encoding' };
  }

  const fileName = '/environment.ts';

  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TS,
  );

  const host: ts.CompilerHost = {
    getSourceFile: (name) => (name === fileName ? source : undefined),
    getDefaultLibFileName: () => '',
    getCurrentDirectory: () => '/',
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (name) => name === fileName,
    readFile: (name) => (name === fileName ? text : undefined),
    writeFile: () => {
      throw new Error('Source analysis must not emit files.');
    },
  };

  const program = ts.createProgram(
    [fileName],
    {
      noLib: true,
      noResolve: true,
      noEmit: true,
      types: [],
      target: ts.ScriptTarget.ES2022,
    },
    host,
  );

  if (program.getSyntacticDiagnostics(source).length !== 0) {
    return { ok: false, reason: 'syntax' };
  }

  const declarations: ts.VariableDeclaration[] = [];

  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) {
      continue;
    }

    const exported = statement.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    );

    if (!exported || !(statement.declarationList.flags & ts.NodeFlags.Const)) {
      continue;
    }

    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === 'environment') {
        declarations.push(declaration);
      }
    }
  }

  const declaration = declarations[0];

  if (declarations.length !== 1 || !declaration?.initializer) {
    return { ok: false, reason: 'unsupported-shape' };
  }

  const initializer = unwrap(declaration.initializer);

  if (!ts.isObjectLiteralExpression(initializer)) {
    return { ok: false, reason: 'unsupported-shape' };
  }

  const names = new Set<string>();
  let production: boolean | undefined;

  for (const property of initializer.properties) {
    if (
      !ts.isPropertyAssignment(property) ||
      !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
    ) {
      return { ok: false, reason: 'unsupported-shape' };
    }

    const name = property.name.text;

    if (names.has(name) || name === '__proto__') {
      return { ok: false, reason: 'unsupported-shape' };
    }

    names.add(name);

    if (name === 'production') {
      const value = unwrap(property.initializer);

      if (value.kind === ts.SyntaxKind.TrueKeyword) {
        production = true;
      } else if (value.kind === ts.SyntaxKind.FalseKeyword) {
        production = false;
      } else {
        return { ok: false, reason: 'unsupported-shape' };
      }
    }
  }

  if (production === undefined) {
    return { ok: false, reason: 'unsupported-shape' };
  }

  return { ok: true, production };
}
