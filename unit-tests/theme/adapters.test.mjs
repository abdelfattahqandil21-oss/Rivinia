import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readModel } from '../../projects/theme/tokens/generate.mjs';
import { adapterMappings, renderAdapters } from '../../projects/theme/tokens/generate-adapters.mjs';
const model = readModel();
const assets = renderAdapters(model);
test('every canonical color maps directly to its semantic token', () => {
  const mappings = adapterMappings(model);
  for (const role of model.schema.colorRoles) {
    assert.equal(mappings.colors[`rv-${role}`], `var(--rv-color-${role})`);
    assert.ok(assets['tailwind.css'].includes(`--color-rv-${role}: var(--rv-color-${role});`));
  }
  assert.match(assets['tailwind.css'], /@theme inline/);
});
test('combined stack mapping does not load the base twice', () => {
  assert.match(assets['bootstrap.css'], /@import '.\/theme.css';/);
  assert.doesNotMatch(assets['bootstrap-mapping.css'], /@import/);
  assert.doesNotMatch(assets['bootstrap-mapping.css'], /:root/);
});
test('Bootstrap scopes resolve all roles for their explicit mode', () => {
  for (const mode of ['light', 'dark']) {
    assert.ok(
      assets['bootstrap-mapping.css'].includes(
        `[data-rv-adapter='bootstrap'][data-bs-theme='${mode}']`,
      ),
    );
    for (const role of model.schema.colorRoles)
      assert.ok(assets['bootstrap-mapping.css'].includes(`var(--rv-palette-${mode}-${role})`));
  }
});
