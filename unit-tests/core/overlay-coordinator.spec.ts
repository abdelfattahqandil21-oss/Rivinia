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

describe('overlay coordination', () => {
  it('keeps nested modal dismissal separate from passive visual promotion', () => {
    const coordinator = createOverlayCoordinator();
    const a = coordinator.register(options(null, 'modal'));
    const b = coordinator.register(options(a, 'modal'));
    const select = coordinator.register(options(b));
    const toast = coordinator.register(options(null, 'passive'));
    coordinator.raise(toast);
    expect(coordinator.visualOrder()).toEqual([a, b, select, toast]);
    expect(coordinator.resolveDismissal('escape', [select, b, a])).toBe(select);
    coordinator.removeSubtree(select);
    expect(coordinator.resolveDismissal('escape', [])).toBe(b);
    coordinator.removeSubtree(b);
    expect(coordinator.resolveDismissal('escape', [])).toBe(a);
    expect(coordinator.find(toast)).toBeDefined();
  });

  it('targets the event path before registration order and ignores visual promotion', () => {
    const coordinator = createOverlayCoordinator();
    const a = coordinator.register(options(null));
    const b = coordinator.register(options(null));
    coordinator.raise(a);
    expect(coordinator.visualOrder()).toEqual([b, a]);
    expect(coordinator.resolveDismissal('escape', [])).toBe(b);
    expect(coordinator.resolveDismissal('escape', [a])).toBe(a);
  });

  it('does not dismiss an ancestor for an interaction inside its owned child', () => {
    const coordinator = createOverlayCoordinator();
    const a = coordinator.register(options(null));
    const b = coordinator.register(options(a));
    expect(coordinator.resolveDismissal('outside', [b, a])).toBeNull();
    expect(coordinator.resolveDismissal('outside', [a])).toBe(b);
    expect(coordinator.resolveDismissal('outside', [])).toBe(b);
  });

  it('limits outside requests to the targeted independent root', () => {
    const coordinator = createOverlayCoordinator();
    const a = coordinator.register(options(null));
    const child = coordinator.register(options(a));
    const b = coordinator.register(options(null));
    expect(coordinator.resolveDismissal('outside', [a])).toBe(child);
    expect(coordinator.resolveDismissal('outside', [b])).toBeNull();
    expect(coordinator.removeSubtree(a)).toEqual([child, a]);
    expect(coordinator.visualOrder()).toEqual([b]);
  });

  it('does not fall through modal barriers or non-dismissible participants', () => {
    const coordinator = createOverlayCoordinator();
    const unrelated = coordinator.register(options(null));
    const modal = coordinator.register(options(null, 'modal'));
    const guarded = coordinator.register({ ...options(modal), dismissOnEscape: false });
    expect(coordinator.resolveDismissal('escape', [])).toBeNull();
    coordinator.removeSubtree(guarded);
    expect(coordinator.resolveDismissal('escape', [unrelated])).toBe(modal);
    coordinator.setInteractionEnabled(modal, false);
    expect(coordinator.resolveDismissal('escape', [])).toBeNull();
    coordinator.removeSubtree(modal);
    expect(coordinator.resolveDismissal('escape', [])).toBe(unrelated);
  });

  it('blocks interaction in disabled ancestor subtrees', () => {
    const coordinator = createOverlayCoordinator();
    const a = coordinator.register(options(null));
    coordinator.register(options(a));
    coordinator.setInteractionEnabled(a, false);
    expect(coordinator.resolveDismissal('escape', [])).toBeNull();
  });

  it('rejects foreign parents, passive dismissal, and stale mutation', () => {
    const coordinator = createOverlayCoordinator();
    const other = createOverlayCoordinator();
    const foreign = other.register(options(null));
    expect(() => coordinator.register(options(foreign))).toThrow();
    expect(() =>
      coordinator.register({ ...options(null, 'passive'), dismissOnEscape: true }),
    ).toThrow();
    expect(coordinator.visualOrder()).toEqual([]);
    const id = coordinator.register(options(null));
    coordinator.removeSubtree(id);
    expect(coordinator.removeSubtree(id)).toEqual([]);
    expect(() => {
      coordinator.raise(id);
    }).toThrow();
    expect(coordinator.find(id)).toBeUndefined();
  });
});

describe('application overlay scopes', () => {
  it('rejects cross-scope parents and keeps recognized passive paths in their own scope', () => {
    const coordinator = createOverlayCoordinator();
    const a = Symbol('a');
    const b = Symbol('b');
    const first = coordinator.register({ ...options(null), scopeId: a });
    const passive = coordinator.register({ ...options(null, 'passive'), scopeId: a });
    const second = coordinator.register({ ...options(null), scopeId: b });
    expect(() => coordinator.register({ ...options(first), scopeId: b })).toThrow();
    expect(() => coordinator.register(options(first))).toThrow();
    expect(coordinator.resolveDismissal('escape', [passive])).toBe(first);
    expect(coordinator.resolveDismissal('escape', [])).toBe(second);
    expect(coordinator.removeSubtree(first)).toEqual([first]);
    expect(coordinator.find(second)).toBeDefined();
    expect(coordinator.resolveDismissal('escape', [passive])).toBeNull();
  });
});
