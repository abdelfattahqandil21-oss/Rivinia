import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectRequirements } from './check-workspace.mjs';

test('alphanumeric owner and capability identifiers', () => {
  const result = inspectRequirements(
    '### I18N-LANG-001: Title\n\n**Acceptance:** Example\n## TOAST-A11Y-001: Title\nAcceptance: Example',
  );
  assert.deepEqual(result, { ids: ['I18N-LANG-001', 'TOAST-A11Y-001'], errors: [] });
});
test('missing acceptance fails', () => {
  assert.equal(inspectRequirements('### CORE-RES-001: Title\nNo acceptance').errors.length, 1);
});
test('duplicate acceptance in one requirement fails', () => {
  assert.equal(
    inspectRequirements('### CORE-RES-001: Title\nAcceptance: A\nAcceptance: B').errors.length,
    1,
  );
});
