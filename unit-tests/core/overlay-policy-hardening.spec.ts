import { describe, expect, it } from 'vitest';
import { createOverlayCoordinator } from '../../projects/core/src/public-api';
import type { OverlayOptions, OwnershipId } from '../../projects/core/src/public-api';

function options(
  parentId: OwnershipId | null,
  kind: OverlayOptions['kind'] = 'interactive',
): OverlayOptions {
  return {
    parentId,
    kind,
    dismissOnEscape: kind !== 'passive',
    dismissOnOutside: kind === 'interactive',
  };
}

describe('overlay policy hardening', () => {
  it.each([false, true])(
    'OVL-H01: keeps documented sibling precedence for reverse registration %s',
    (reverse) => {
      const c = createOverlayCoordinator();
      const modal = c.register(options(null, 'modal'));
      const first = c.register(options(modal));
      const second = c.register(options(modal));
      const [a, b] = reverse ? [second, first] : [first, second];
      const older = reverse ? b : a;
      const newer = reverse ? a : b;
      c.raise(older);
      expect(c.visualOrder()).toEqual([modal, newer, older]);
      expect(c.resolveDismissal('outside', [older, modal])).toBe(newer);
      expect(c.resolveDismissal('outside', [newer, modal])).toBe(older);
      expect(c.resolveDismissal('outside', [modal])).toBe(newer);
      expect(c.resolveDismissal('outside', [])).toBe(newer);
      expect(c.resolveDismissal('escape', [older, modal])).toBe(older);
      expect(c.resolveDismissal('escape', [])).toBe(newer);
      expect(c.find(newer)).toBeDefined();
    },
  );
  it('OVL-H02: keeps a disabled nested modal barrier until removal', () => {
    const c = createOverlayCoordinator();
    const outside = c.register(options(null));
    const modal = c.register(options(null, 'modal'));
    const inner = c.register(options(modal, 'modal'));
    const child = c.register(options(inner));
    c.setInteractionEnabled(inner, false);
    expect(c.resolveDismissal('escape', [outside])).toBeNull();
    expect(c.resolveDismissal('outside', [modal])).toBeNull();
    c.setInteractionEnabled(inner, true);
    expect(c.resolveDismissal('escape', [])).toBe(child);
    expect(c.removeSubtree(inner)).toEqual([child, inner]);
    expect(c.resolveDismissal('escape', [])).toBe(modal);
    c.removeSubtree(modal);
    expect(c.resolveDismissal('escape', [])).toBe(outside);
  });
  it('OVL-H03: isolates scopes even through passive paths, stale identities and visual raises', () => {
    const c = createOverlayCoordinator();
    const a = Symbol('a');
    const b = Symbol('b');
    const root = c.register({ ...options(null), scopeId: a });
    const child = c.register({ ...options(root), scopeId: a });
    const passive = c.register({ ...options(null, 'passive'), scopeId: a });
    const other = c.register({ ...options(null), scopeId: b });
    c.raise(root);
    expect(c.resolveDismissal('escape', [Symbol(), passive])).toBe(child);
    expect(c.resolveDismissal('outside', [root])).toBe(child);
    expect(c.removeSubtree(root)).toEqual([child, root]);
    expect(c.resolveDismissal('escape', [child, passive])).toBeNull();
    expect(c.resolveDismissal('escape', [child])).toBe(other);
    expect(c.find(other)).toBeDefined();
  });
  it('OVL-H04: isolates caller options and returned snapshots', () => {
    const c = createOverlayCoordinator();
    const input = { ...options(null) };
    const id = c.register(input);
    input.dismissOnEscape = false;
    const snapshot = c.find(id);
    if (snapshot === undefined) throw new Error('Missing snapshot');
    Reflect.set(snapshot, 'interactionEnabled', false);
    Reflect.set(snapshot, 'dismissOnEscape', false);
    expect(c.resolveDismissal('escape', [])).toBe(id);
    expect(c.find(id)?.interactionEnabled).toBe(true);
    expect(c.find(id)?.dismissOnEscape).toBe(true);
  });
  it('OVL-H05: repeatedly removes branches without reviving stale ownership', () => {
    const c = createOverlayCoordinator();
    const root = c.register(options(null));
    for (let i = 0; i < 1000; i++) {
      const branch = c.register(options(root));
      const leaf = c.register(options(branch));
      const passive = c.register(options(leaf, 'passive'));
      c.raise(root);
      expect(c.resolveDismissal('escape', [])).toBe(leaf);
      expect(c.resolveDismissal('outside', [root])).toBe(leaf);
      expect(c.removeSubtree(branch)).toEqual([passive, leaf, branch]);
      expect(c.find(leaf)).toBeUndefined();
      expect(c.visualOrder()).toEqual([root]);
    }
    expect(c.resolveDismissal('escape', [])).toBe(root);
  });

  it('OVL-H06: protects nested event branches and resolves outside siblings in either order', () => {
    for (const reverse of [false, true]) {
      const c = createOverlayCoordinator();
      const modal = c.register(options(null, 'modal'));
      const parent = c.register(options(modal));
      const first = c.register(options(parent));
      const second = c.register(options(parent));
      const [older, newer] = reverse ? [second, first] : [first, second];
      const child = c.register(options(newer));

      expect(c.resolveDismissal('outside', [child, newer, parent, modal])).toBe(older);
      expect(c.resolveDismissal('outside', [parent, modal])).toBe(child);
      expect(c.resolveDismissal('outside', [older, parent, modal])).toBe(child);
      expect(c.resolveDismissal('outside', [modal])).toBe(child);
      expect(c.resolveDismissal('outside', [])).toBe(child);
    }
  });

  it('OVL-H07: keeps outside candidates within independent roots', () => {
    const c = createOverlayCoordinator();
    const firstRoot = c.register(options(null));
    const firstChild = c.register(options(firstRoot));
    const secondRoot = c.register(options(null));
    const secondChild = c.register(options(secondRoot));

    expect(c.resolveDismissal('outside', [firstRoot])).toBe(firstChild);
    expect(c.resolveDismissal('outside', [secondRoot])).toBe(secondChild);
    expect(c.resolveDismissal('outside', [secondChild, secondRoot])).toBeNull();
  });
});
