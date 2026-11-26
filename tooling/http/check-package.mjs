import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import ts from 'typescript';

const root = new URL('../../dist/http/', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const pkg = JSON.parse(read('package.json'));
const entries = {
  '.': {
    runtime: ['joinUrl', 'resolveRiviniaApiUrl'],
    types: [],
    imports: [],
  },
  './operation': {
    runtime: ['createRiviniaOperation'],
    types: [
      'OperationConcurrency',
      'OperationCancellationReason',
      'OperationResult',
      'OperationExecutionState',
      'OperationExecution',
      'OperationSummary',
      'OperationDisplayData',
      'OperationOptions',
      'RiviniaOperation',
    ],
    imports: ['@angular/core', 'rxjs'],
  },
  './reactive': {
    runtime: ['connectRiviniaOperation'],
    types: [
      'OperationBinding',
      'OperationBindingState',
      'OperationBindingOptions',
      'SignalOperationBindingOptions',
      'ObservableOperationBindingOptions',
    ],
    imports: ['@angular/core', '@angular/common', 'rxjs'],
  },
  './tracking': {
    runtime: [
      'createRiviniaActivity',
      'RiviniaHttpActivity',
      'provideRiviniaHttpTracking',
      'riviniaHttpTrackingInterceptor',
      'RIVINIA_HTTP_TRACKING_GROUP',
      'RIVINIA_SKIP_HTTP_TRACKING',
    ],
    types: ['ActivitySource', 'RiviniaActivity', 'HttpTrackingOptions'],
    imports: ['@angular/core', '@angular/common/http', 'rxjs'],
  },
  './query': {
    runtime: ['defineRiviniaQuery', 'createRiviniaQueryRegistry'],
    types: [
      'QueryKeyPart',
      'QueryKey',
      'QueryRetentionOptions',
      'QueryDefinitionOptions',
      'RiviniaQueryDefinition',
      'QueryState',
      'QueryFetchDecision',
      'RiviniaQueryHandle',
      'QueryRegistryOptions',
      'RiviniaQueryRegistry',
    ],
    imports: ['@angular/core', '@angular/common', '@rivinia/http/operation'],
  },
  './events': {
    runtime: ['selectRiviniaHttpResponse'],
    types: ['HttpResponseSelectionOptions'],
    imports: ['@angular/core', '@angular/common/http', 'rxjs'],
  },
};

function sameNames(actual, expected) {
  assert.deepEqual([...actual].sort(), [...expected].sort());
}
assert.equal(pkg.name, '@rivinia/http');
assert.equal(pkg.version, '2.0.0-alpha.2');
assert.equal(pkg.sideEffects, false);
assert.deepEqual(pkg.dependencies, { tslib: '^2.8.1' });
assert.deepEqual(pkg.peerDependencies, {
  '@angular/core': '^22.3.0',
  '@angular/common': '^22.3.0',
  rxjs: '^7.8.0',
});
sameNames(Object.keys(pkg.exports), [...Object.keys(entries), './package.json']);
assert.deepEqual(pkg.exports['./package.json'], { default: './package.json' });
for (const field of ['bin', 'schematics', 'ng-add', 'optionalDependencies', 'bundledDependencies'])
  assert.ok(!(field in pkg));
for (const asset of ['LICENSE', 'README.md', 'CHANGELOG.md']) assert.ok(read(asset).length);
const bundles = [];
for (const [entry, expected] of Object.entries(entries)) {
  const paths = pkg.exports[entry];
  sameNames(Object.keys(paths), ['types', 'default']);
  bundles.push(paths.default.split('/').at(-1));
  const code = read(paths.default);
  const js = ts.createSourceFile(
    paths.default,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  const declarationPath = fileURLToPath(new URL(paths.types, root));
  const program = ts.createProgram([declarationPath], {
    noEmit: true,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    module: ts.ModuleKind.Preserve,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(declarationPath);
  assert.ok(source, `${entry} declaration entry missing`);
  const symbol = checker.getSymbolAtLocation(source);
  assert.ok(symbol, `${entry} declaration module missing`);
  const exports = checker.getExportsOfModule(symbol);
  sameNames(
    exports.map((symbol) => symbol.name),
    [...expected.runtime, ...expected.types],
  );
  const runtime = [];
  function inspect(node) {
    if (ts.isImportDeclaration(node))
      assert.ok(
        expected.imports.includes(node.moduleSpecifier.text),
        entry + ' imports ' + node.moduleSpecifier.text,
      );
    if (ts.isExportDeclaration(node)) {
      assert.ok(!node.moduleSpecifier && ts.isNamedExports(node.exportClause));
      runtime.push(...node.exportClause.elements.map((element) => element.name.text));
    }
    assert.ok(
      !(
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.text === 'require')
      ),
    );
    ts.forEachChild(node, inspect);
  }
  inspect(js);
  sameNames(runtime, expected.runtime);
  console.log(
    entry,
    'raw/gzip/Brotli bytes',
    Buffer.byteLength(code),
    gzipSync(code).length,
    brotliCompressSync(code).length,
  );
}
sameNames(
  readdirSync(new URL('fesm2022/', root)).filter((name) => name.endsWith('.mjs')),
  bundles,
);
