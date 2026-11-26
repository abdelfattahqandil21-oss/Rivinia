import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dimension,
  readModel,
  validatePalette,
  renderBase,
  renderGold,
  renderConsumer,
} from '../../projects/theme/tokens/generate.mjs';

const model = readModel();

test('every declared opaque color role is complete for each brand and mode', () => {
  for (const palette of Object.values(model.palettes)) {
    for (const mode of ['light', 'dark']) {
      assert.deepEqual(Object.keys(palette[mode]).sort(), [...model.schema.colorRoles].sort());
    }
  }
});
test('rejects missing and unknown color roles', () => {
  const missing = structuredClone(model.palettes.default);
  delete missing.light.primary;
  assert.throws(() => validatePalette(model.schema, missing, 'missing'));
  const extra = structuredClone(model.palettes.default);
  extra.dark.unknown = '#000000';
  assert.throws(() => validatePalette(model.schema, extra, 'extra'));
});
test('rejects CSS fragments and low contrast palettes', () => {
  const invalid = structuredClone(model.palettes.default);
  invalid.light.primary = '#fff; display: none';
  assert.throws(() => validatePalette(model.schema, invalid, 'invalid'));
  invalid.light.primary = invalid.light.surface;
  assert.throws(() => validatePalette(model.schema, invalid, 'contrast'));
});
test('rejects invalid dimension values', () => {
  for (const value of [NaN, Infinity, -1, '1rem']) {
    assert.throws(() => dimension('rem', value));
  }
  assert.throws(() => dimension('font', 'system-ui; display: none'));
});
test('base declares semantic aliases at mode boundaries, not at brand boundaries', () => {
  const css = renderBase(model);
  assert.match(css, /\[data-rv-theme='dark'\] \{\s*color-scheme: dark;/);
  assert.match(css, /--rv-color-primary: var\(--rv-palette-dark-primary\);/);
  assert.match(css, /@media \(prefers-color-scheme: dark\)/);
  assert.doesNotMatch(css, /data-rv-brand='gold'/);
  assert.doesNotMatch(renderGold(model), /--rv-color-primary:/);
});
test('consumer template does not declare competing semantic colors', () => {
  const css = renderConsumer(model);
  assert.doesNotMatch(css, /--rv-color-[\w-]+:/);
  assert.match(css, /:where\(:root\):not\(\[data-rv-brand\]\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
