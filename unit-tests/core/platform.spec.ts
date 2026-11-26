// @vitest-environment jsdom
import { expect, it } from 'vitest';
import {
  composedContains,
  composedParent,
  resolvePlatformContext,
} from '../../projects/core/src/public-api';

it('CORE-PLAT-002: uses the supplied document realm', () => {
  const context = resolvePlatformContext(document);
  expect(context.kind).toBe('browser');
  if (context.kind === 'browser') expect(context.window).toBe(document.defaultView);
  expect(resolvePlatformContext(document.implementation.createHTMLDocument())).toEqual({
    kind: 'server',
  });
});

it('CORE-PLAT-003: follows assigned slots and shadow hosts', () => {
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const slot = document.createElement('slot');
  const child = document.createElement('span');
  shadow.append(slot);
  host.append(child);
  expect(composedParent(child)).toBe(slot);
  expect(composedParent(shadow)).toBe(host);
  expect(composedContains(host, child)).toBe(true);
  expect(composedContains(child, child)).toBe(true);
  expect(composedContains(child, host)).toBe(false);
  expect(composedContains(document.createElement('div'), child)).toBe(false);
});
