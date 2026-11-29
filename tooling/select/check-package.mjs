import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import ts from 'typescript';
const root = new URL('../../dist/select/', import.meta.url);
const read = (name) => readFileSync(new URL(name, root), 'utf8');
const pkg = JSON.parse(read('package.json'));
const expected = {
  '.': ['RiviniaSelection', 'RiviniaListboxSession'],
  './headless': [
    'RiviniaSelectController',
    'bindRiviniaSelectField',
    'RiviniaListboxDirective',
    'RiviniaListboxOptionDirective',
  ],
  './list': ['RiviniaListboxComponent'],
  './ui': ['RiviniaSelectComponent'],
  './combobox': ['RiviniaComboboxComponent'],
  './data': ['createRiviniaSelectData'],
  './tree': ['RiviniaTreeSelection', 'RiviniaTreeSelectComponent'],
};
const allowed = {
  '.': ['@angular/core', '@rivinia/core'],
  './headless': ['@angular/core', '@rivinia/core', '@rivinia/select'],
  './list': ['@angular/core', '@rivinia/core', '@rivinia/select/headless'],
  './ui': ['@angular/common', '@angular/core', '@rivinia/core', '@rivinia/select/headless'],
  './combobox': ['@angular/core', '@rivinia/core', '@rivinia/select/headless'],
  './data': ['@angular/core', '@rivinia/core'],
  './tree': ['@angular/core', '@rivinia/core', '@rivinia/select'],
};
assert.equal(pkg.name, '@rivinia/select');
assert.equal(pkg.sideEffects, false);
assert.deepEqual(
  Object.keys(pkg.exports).sort(),
  [...Object.keys(expected), './package.json'].sort(),
);
for (const [entry, names] of Object.entries(expected)) {
  const target = pkg.exports[entry];
  assert.ok(target.types && target.default, entry);
  const declarations = read(target.types);
  assert.ok(declarations);
  if (entry === './ui' || entry === './list' || entry === './combobox') {
    assert.doesNotMatch(
      declarations,
      /["']@rivinia\/select["']/u,
      `${entry}: public types must flow through headless`,
    );
  }
  const code = read(target.default);
  const ast = ts.createSourceFile(
    target.default,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  const actual = [];
  for (const statement of ast.statements) {
    if (ts.isImportDeclaration(statement)) {
      const imported = statement.moduleSpecifier.text;
      const privateOverlay =
        (entry === './ui' || entry === './combobox' || entry === './tree') &&
        /^\.\/floating-panel-[\w-]+\.mjs$/u.test(imported);
      const privateSearch =
        (entry === './headless' || entry === './tree') &&
        /^\.\/local-search-[\w-]+\.mjs$/u.test(imported);
      if (privateOverlay || privateSearch) {
        const chunk = read(`fesm2022/${imported.slice(2)}`);
        const source = ts.createSourceFile(
          imported,
          chunk,
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.JS,
        );
        for (const dependency of source.statements.filter(ts.isImportDeclaration)) {
          assert.ok(
            ['@rivinia/core', 'tslib'].includes(dependency.moduleSpecifier.text),
            `${imported}: unexpected import ${dependency.moduleSpecifier.text}`,
          );
        }
      } else {
        assert.ok(
          [...allowed[entry], 'tslib'].includes(imported),
          `${entry}: unexpected import ${imported}`,
        );
      }
    }
    if (ts.isExportDeclaration(statement)) {
      assert.ok(
        !statement.moduleSpecifier &&
          statement.exportClause &&
          ts.isNamedExports(statement.exportClause),
      );
      actual.push(...statement.exportClause.elements.map((element) => element.name.text));
    }
  }
  assert.deepEqual(actual.sort(), [...names].sort(), entry);
  console.log(
    entry,
    'raw/gzip/Brotli bytes',
    Buffer.byteLength(code),
    gzipSync(code).length,
    brotliCompressSync(code).length,
  );
}
console.log('PASS: entry boundaries; standalone artifact sizes, not consumer bundle deltas.');
