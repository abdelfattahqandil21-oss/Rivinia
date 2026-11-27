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
  './overlay': ['connectRiviniaSelectPanel'],
  './ui': ['RiviniaSelectComponent'],
  './combobox': ['RiviniaComboboxComponent'],
  './data': ['createRiviniaSelectData'],
  './history': ['createRiviniaSelectionHistory', 'prioritizeRiviniaOptions'],
  './tree': ['RiviniaTreeSelection'],
};
const allowed = {
  '.': ['@angular/core', '@rivinia/core'],
  './headless': ['@angular/core', '@rivinia/core', '@rivinia/select'],
  './list': ['@angular/core', '@rivinia/core', '@rivinia/select/headless'],
  './overlay': ['@rivinia/core'],
  './ui': [
    '@angular/common',
    '@angular/core',
    '@rivinia/core',
    '@rivinia/select/headless',
    '@rivinia/select/overlay',
  ],
  './combobox': [
    '@angular/core',
    '@rivinia/core',
    '@rivinia/select/headless',
    '@rivinia/select/overlay',
  ],
  './data': ['@angular/core', '@rivinia/core'],
  './history': ['@angular/core'],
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
  assert.ok(read(target.types));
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
    if (ts.isImportDeclaration(statement))
      assert.ok(
        [...allowed[entry], 'tslib'].includes(statement.moduleSpecifier.text),
        `${entry}: unexpected import ${statement.moduleSpecifier.text}`,
      );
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
