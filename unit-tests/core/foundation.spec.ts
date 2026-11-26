import { describe, expect, it } from 'vitest';
import {
  createOwnershipTree,
  createResourceScope,
  resolveNavigation,
  resolvePlatformContext,
} from '../../projects/core/src/public-api';

describe('CORE-PLAT-001: platform context', () => {
  it('resolves server context without reading browser globals', () => {
    expect(resolvePlatformContext(null)).toEqual({ kind: 'server' });
  });
});

describe('CORE-RES-001 through CORE-RES-003: resource scope', () => {
  it('releases independent handles and remaining resources in reverse order', () => {
    const scope = createResourceScope();
    const calls: number[] = [];
    const first = scope.own(() => {
      calls.push(1);
    });
    const second = scope.own(() => {
      calls.push(2);
    });
    scope.own(() => {
      calls.push(3);
    });
    scope.own(() => {
      calls.push(4);
    });
    second.dispose();
    second.dispose();
    expect(first.disposed).toBe(false);
    scope.dispose();
    scope.dispose();
    expect(calls).toEqual([2, 4, 3, 1]);
    expect(first.disposed).toBe(true);
    expect(scope.disposed).toBe(true);
  });

  it('marks disposed before callbacks and rejects late registrations', () => {
    const scope = createResourceScope();
    let calls = 0;
    scope.own(() => {
      calls++;
      expect(scope.disposed).toBe(true);
      scope.dispose();
      expect(() => scope.own(() => undefined)).toThrow();
    });
    scope.dispose();
    expect(calls).toBe(1);
  });

  it('retires a failing independent handle before invoking its cleanup', () => {
    const scope = createResourceScope();
    const failing = scope.own(() => {
      throw new Error('failure');
    });
    let siblingReleased = false;
    scope.own(() => {
      siblingReleased = true;
    });
    expect(() => {
      failing.dispose();
    }).toThrow('failure');
    expect(failing.disposed).toBe(true);
    failing.dispose();
    expect(siblingReleased).toBe(false);
    scope.dispose();
    expect(siblingReleased).toBe(true);
  });

  it('continues cleanup and aggregates failures', () => {
    const scope = createResourceScope();
    let cleaned = false;
    scope.own(() => {
      cleaned = true;
    });
    scope.own(() => {
      throw new Error('failure');
    });
    expect(() => {
      scope.dispose();
    }).toThrow(AggregateError);
    expect(cleaned).toBe(true);
    expect(scope.disposed).toBe(true);
  });
});

describe('CORE-OWN-001 through CORE-OWN-007: ownership tree', () => {
  it('preserves ordering and independent roots', () => {
    const tree = createOwnershipTree();
    const root = tree.register(null);
    const unrelated = tree.register(null);
    const first = tree.register(root);
    const second = tree.register(root);
    const grandchild = tree.register(first);
    expect(tree.childrenOf(root).map((node) => node.id)).toEqual([first, second]);
    expect(tree.descendantsOf(root).map((node) => node.id)).toEqual([first, grandchild, second]);
    expect(tree.ancestorsOf(grandchild).map((node) => node.id)).toEqual([first, root]);
    expect(tree.rootOf(grandchild)?.id).toBe(root);
    expect(tree.find(grandchild)?.depth).toBe(2);
    expect(tree.removeSubtree(root)).toEqual([grandchild, first, second, root]);
    expect(tree.has(unrelated)).toBe(true);
    expect(tree.removeSubtree(root)).toEqual([]);
    expect(() => tree.register(root)).toThrow();
  });

  it('rejects foreign parents and returns independent snapshots', () => {
    const left = createOwnershipTree();
    const right = createOwnershipTree();
    const id = left.register(null);
    expect(() => right.register(id)).toThrow();
    expect(left.find(id)).not.toBe(left.find(id));
    expect(right.rootOf(id)).toBeUndefined();
    expect(right.childrenOf(id)).toEqual([]);
    expect(left.register(null)).not.toBe(id);
  });

  it('supports deep trees without recursive removal', () => {
    const tree = createOwnershipTree();
    const root = tree.register(null);
    let current = root;
    for (let i = 0; i < 10000; i++) current = tree.register(current);
    expect(tree.find(current)?.depth).toBe(10000);
    expect(tree.removeSubtree(root)).toHaveLength(10001);
  });
});

describe('CORE-COL-001 through CORE-COL-004: navigation', () => {
  const items = [
    { key: 'a', eligible: true },
    { key: 'b', eligible: false },
    { key: 'c', eligible: true },
  ];
  it('moves through eligible candidates without selecting anything', () => {
    expect(resolveNavigation({ items, activeKey: 'a', direction: 'next', wrap: false })).toBe('c');
    expect(resolveNavigation({ items, activeKey: 'b', direction: 'previous', wrap: false })).toBe(
      'a',
    );
    expect(resolveNavigation({ items, activeKey: 'c', direction: 'next', wrap: true })).toBe('a');
    expect(resolveNavigation({ items, activeKey: 'c', direction: 'next', wrap: false })).toBe('c');
    expect(resolveNavigation({ items, activeKey: null, direction: 'previous', wrap: false })).toBe(
      'c',
    );
    expect(
      resolveNavigation({ items, activeKey: 'missing', direction: 'first', wrap: false }),
    ).toBe('a');
    expect(resolveNavigation({ items, activeKey: 'a', direction: 'last', wrap: false })).toBe('c');
  });
  it('handles empty and ineligible collections', () => {
    expect(
      resolveNavigation({ items: [], activeKey: null, direction: 'next', wrap: true }),
    ).toBeNull();
    expect(
      resolveNavigation({
        items: [{ key: 'b', eligible: false }],
        activeKey: 'b',
        direction: 'next',
        wrap: true,
      }),
    ).toBeNull();
    expect(
      resolveNavigation({
        items: [
          { key: 'a', eligible: true },
          { key: 'b', eligible: false },
        ],
        activeKey: 'b',
        direction: 'next',
        wrap: false,
      }),
    ).toBeNull();
  });
  it('rejects duplicates and invalid numeric keys', () => {
    expect(() =>
      resolveNavigation({
        items: [...items, { key: 'a', eligible: false }],
        activeKey: null,
        direction: 'first',
        wrap: false,
      }),
    ).toThrow();
    expect(() =>
      resolveNavigation({
        items: [{ key: Infinity, eligible: true }],
        activeKey: null,
        direction: 'first',
        wrap: false,
      }),
    ).toThrow(RangeError);
  });
});
