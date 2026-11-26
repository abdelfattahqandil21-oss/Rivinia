import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const packageRoot = resolve('dist/env');
const sourceRoot = resolve('projects/env');

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

const manifest = readJson(resolve(packageRoot, 'package.json'));

assert.equal(manifest.name, '@rivinia/env');
assert.equal(manifest.version, '2.0.0-alpha.2');
assert.equal(manifest.type, 'module');
assert.equal(manifest.sideEffects, false);

assert.deepEqual(manifest.dependencies, {
  'jsonc-parser': '3.3.1',
});

assert.deepEqual(manifest.peerDependencies, {
  '@angular-devkit/schematics': '~22.3.0',
  typescript: '>=6.0.0 <6.1.0',
});

assert.equal(manifest.optionalDependencies, undefined);
assert.equal(manifest['ng-add']?.save, 'devDependencies');

console.log('PASS: exact approved package dependency contract');

assert.deepEqual(manifest.exports, {
  '.': {
    types: './types/rivinia-env.d.ts',
    default: './fesm2022/rivinia-env.mjs',
  },
  './package.json': {
    default: './package.json',
  },
});

const rootEntry = manifest.exports['.'];

assert.equal(manifest.types, rootEntry.types);
assert.equal(manifest.typings, rootEntry.types);
assert.equal(manifest.main, rootEntry.default);
assert.equal(manifest.module, rootEntry.default);

console.log('PASS: exact public package entry-point boundary');

const runtimePath = resolve(packageRoot, rootEntry.default);
const runtimeText = readFileSync(runtimePath, 'utf8');

const runtimeSource = ts.createSourceFile(
  runtimePath,
  runtimeText,
  ts.ScriptTarget.ES2022,
  true,
  ts.ScriptKind.JS,
);

assert.deepEqual(runtimeSource.parseDiagnostics, []);

for (const statement of runtimeSource.statements) {
  const isEmptyExport =
    ts.isExportDeclaration(statement) &&
    statement.moduleSpecifier === undefined &&
    statement.exportClause !== undefined &&
    ts.isNamedExports(statement.exportClause) &&
    statement.exportClause.elements.length === 0;

  assert.ok(
    isEmptyExport || ts.isEmptyStatement(statement),
    `Unexpected runtime statement: ${ts.SyntaxKind[statement.kind]}`,
  );
}

console.log('PASS: no runtime imports or executable implementation');

const runtime = await import(pathToFileURL(runtimePath).href);

assert.deepEqual(Object.keys(runtime), []);

console.log('PASS: zero public runtime exports');

const declarationPath = resolve(packageRoot, rootEntry.types);

const program = ts.createProgram([declarationPath], {
  strict: true,
  noUncheckedIndexedAccess: true,
  exactOptionalPropertyTypes: true,
  noEmit: true,
  skipLibCheck: false,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  types: [],
});

const diagnostics = ts.getPreEmitDiagnostics(program);

assert.equal(
  diagnostics.length,
  0,
  diagnostics
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    .join('\n'),
);

const checker = program.getTypeChecker();
const declarationSource = program.getSourceFile(declarationPath);

assert.ok(declarationSource);

const moduleSymbol = checker.getSymbolAtLocation(declarationSource);

assert.ok(moduleSymbol);

const exportedSymbols = checker.getExportsOfModule(moduleSymbol);

assert.deepEqual(
  exportedSymbols.map((symbol) => symbol.getName()),
  ['BaseEnvironment'],
);

const exportedSymbol = exportedSymbols[0];

assert.ok(exportedSymbol);

const environmentSymbol =
  exportedSymbol.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(exportedSymbol)
    : exportedSymbol;

assert.ok(environmentSymbol.flags & ts.SymbolFlags.Interface);

const declarations = environmentSymbol.declarations;

assert.ok(declarations);
assert.equal(declarations.length, 1);

const declaration = declarations[0];

assert.ok(ts.isInterfaceDeclaration(declaration));
assert.equal(declaration.typeParameters?.length ?? 0, 0);
assert.equal(declaration.heritageClauses?.length ?? 0, 0);
assert.equal(declaration.members.length, 2);

const environmentType = checker.getDeclaredTypeOfSymbol(environmentSymbol);

const properties = checker.getPropertiesOfType(environmentType);

assert.deepEqual(properties.map((property) => property.getName()).sort(), [
  'production',
  'version',
]);

const expectedTypes = {
  production: 'boolean',
  version: 'string',
};

for (const property of properties) {
  const propertyDeclarations = property.declarations;

  assert.ok(propertyDeclarations);
  assert.equal(propertyDeclarations.length, 1);

  const propertyDeclaration = propertyDeclarations[0];

  assert.ok(ts.isPropertySignature(propertyDeclaration));

  assert.ok(
    propertyDeclaration.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.ReadonlyKeyword,
    ),
    `${property.getName()} must remain readonly`,
  );

  assert.equal(
    property.flags & ts.SymbolFlags.Optional,
    0,
    `${property.getName()} must remain required`,
  );

  const propertyType = checker.getTypeOfSymbolAtLocation(property, propertyDeclaration);

  assert.equal(checker.typeToString(propertyType), expectedTypes[property.getName()]);
}

assert.deepEqual(checker.getIndexInfosOfType(environmentType), []);

console.log('PASS: exact BaseEnvironment interface contract');

for (const file of ['LICENSE', 'README.md', 'CHANGELOG.md']) {
  assert.deepEqual(
    readFileSync(resolve(packageRoot, file)),
    readFileSync(resolve(sourceRoot, file)),
    `Unexpected package asset drift: ${file}`,
  );
}

console.log('PASS: package documentation and license assets');

const foundationOnly = process.argv.includes('--foundation');

assert.equal(manifest.schematics, foundationOnly ? undefined : './schematics/collection.json');

assert.equal(manifest.bin, undefined);

if (!foundationOnly) {
  const require = createRequire(import.meta.url);
  const schematicRoot = resolve(packageRoot, 'schematics');

  const boundary = readJson(resolve(schematicRoot, 'package.json'));

  assert.equal(boundary.type, 'commonjs');

  const collection = readJson(resolve(schematicRoot, 'collection.json'));

  const expected = ['apply', 'inspect', 'ng-add', 'plan', 'revert', 'validate-plan'];

  assert.deepEqual(Object.keys(collection.schematics).sort(), expected);

  for (const name of expected) {
    const definition = collection.schematics[name];

    const [file, symbol] = definition.factory.split('#');

    assert.ok(file);
    assert.ok(symbol);

    const implementation = require(resolve(schematicRoot, file));

    assert.equal(typeof implementation[symbol], 'function');

    const schema = readJson(resolve(schematicRoot, definition.schema));

    assert.equal(schema.type, 'object');
    assert.equal(schema.additionalProperties, false);
  }

  console.log('PASS: six executable CommonJS schematic factories');
  console.log('PASS: six packaged command schemas');
} else {
  console.log('PASS: foundation-only command boundary');
}
console.log('ENV PACKAGE ARTIFACT VERIFICATION PASSED');
