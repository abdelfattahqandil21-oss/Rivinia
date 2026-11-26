import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Tree } = require('@angular-devkit/schematics');
const { ngAdd } = require('../../projects/theme/theme-ng-add.cjs');
const ctx = { logger: { info() {} } };
function fixture(styles = ['src/styles.css'], configurations = {}) {
  const tree = Tree.empty();
  tree.create(
    '/angular.json',
    '// preserve me\n' +
      JSON.stringify(
        {
          projects: {
            app: {
              projectType: 'application',
              sourceRoot: 'src',
              architect: {
                build: {
                  builder: '@angular/build:application',
                  options: { styles },
                  configurations,
                },
              },
            },
          },
        },
        null,
        2,
      ),
  );
  tree.create('/src/styles.css', '/* existing */');
  return tree;
}
test('create once, preserve JSONC comments and existing user tokens', () => {
  const tree = fixture();
  ngAdd({})(tree, ctx);
  assert.ok(tree.read('/angular.json').toString().startsWith('// preserve me'));
  tree.overwrite('/src/theme.tokens.css', '/* user values */');
  const before = tree.read('/angular.json').toString();
  ngAdd({})(tree, ctx);
  assert.equal(tree.read('/angular.json').toString(), before);
  assert.equal(tree.read('/src/theme.tokens.css').toString(), '/* user values */');
});
test('reject path traversal, configuration overrides and duplicate base before edits', () => {
  for (const [tree, options] of [
    [fixture(), { tokensPath: '../outside.css' }],
    [fixture([], { production: { styles: [] } }), {}],
    [
      fixture(['node_modules/@rivinia/theme/theme.css', 'node_modules/@rivinia/theme/theme.css']),
      {},
    ],
  ]) {
    const before = tree.read('/angular.json').toString();
    assert.throws(() => ngAdd(options)(tree, ctx));
    assert.equal(tree.read('/angular.json').toString(), before);
    assert.equal(tree.exists('/src/theme.tokens.css'), false);
  }
});
test('reject a direct adapter import without creating tokens', () => {
  const tree = fixture();
  tree.overwrite('/src/styles.css', "@import '@rivinia/theme/tailwind.css';");
  assert.throws(() => ngAdd({})(tree, ctx));
  assert.equal(tree.exists('/src/theme.tokens.css'), false);
});
