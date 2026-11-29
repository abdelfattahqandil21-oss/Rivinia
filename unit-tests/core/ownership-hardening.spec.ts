import { describe, expect, it } from 'vitest';
import { createOwnershipTree } from '../../projects/core/src/public-api';
import type { OwnershipId, OwnershipNode, OwnershipTree } from '../../projects/core/src/public-api';

function expectMissing(tree: OwnershipTree, id: OwnershipId): void {
  expect(tree.has(id)).toBe(false);
  expect(tree.find(id)).toBeUndefined();
  expect(tree.rootOf(id)).toBeUndefined();
  expect(tree.childrenOf(id)).toEqual([]);
  expect(tree.ancestorsOf(id)).toEqual([]);
  expect(tree.descendantsOf(id)).toEqual([]);
  expect(tree.removeSubtree(id)).toEqual([]);
}

describe('ownership tree hardening', () => {
  it('OWN-H01: supports 100,000 levels without recursive overflow', () => {
    const tree = createOwnershipTree();
    const root = tree.register(null);
    const unrelated = tree.register(null);

    const chain = [root];
    let parent = root;

    for (let i = 0; i < 100_000; i++) {
      parent = tree.register(parent);
      chain.push(parent);
    }

    expect(tree.find(parent)?.depth).toBe(100_000);
    expect(tree.rootOf(parent)?.id).toBe(root);

    expect(tree.ancestorsOf(parent).map((node) => node.id)).toEqual(chain.slice(0, -1).reverse());

    expect(tree.descendantsOf(root).map((node) => node.id)).toEqual(chain.slice(1));

    expect(tree.removeSubtree(root)).toEqual([...chain].reverse());

    expectMissing(tree, root);
    expectMissing(tree, parent);
    expect(tree.has(unrelated)).toBe(true);
  });

  it('OWN-H02: preserves order and isolation across 50,000 siblings', () => {
    const tree = createOwnershipTree();
    const root = tree.register(null);

    const children = Array.from({ length: 50_000 }, () => tree.register(root));

    expect(tree.childrenOf(root).map((node) => node.id)).toEqual(children);

    const target = children.at(25_000);

    if (target === undefined) {
      throw new Error('Missing test target.');
    }

    const first = tree.register(target);
    const second = tree.register(target);
    const grandchild = tree.register(first);

    expect(tree.removeSubtree(target)).toEqual([grandchild, first, second, target]);

    expect(tree.childrenOf(root).map((node) => node.id)).toEqual(
      children.filter((id) => id !== target),
    );

    expectMissing(tree, target);
    expectMissing(tree, grandchild);

    expect(tree.descendantsOf(root)).toHaveLength(49_999);
    expect(tree.removeSubtree(root)).toHaveLength(50_000);
  });

  it('OWN-H03: isolates 10,000 independent roots', () => {
    const tree = createOwnershipTree();

    const branches = Array.from({ length: 10_000 }, () => {
      const root = tree.register(null);
      const child = tree.register(root);

      return { root, child };
    });

    for (const [index, branch] of branches.entries()) {
      if (index % 2 === 0) {
        expect(tree.removeSubtree(branch.root)).toEqual([branch.child, branch.root]);
      }
    }

    for (const [index, branch] of branches.entries()) {
      if (index % 2 === 0) {
        expectMissing(tree, branch.root);
        expectMissing(tree, branch.child);
      } else {
        expect(tree.has(branch.root)).toBe(true);
        expect(tree.rootOf(branch.child)?.id).toBe(branch.root);
        expect(tree.find(branch.child)?.depth).toBe(1);
        expect(tree.childrenOf(branch.root)).toHaveLength(1);
      }
    }
  });

  it('OWN-H04: never revives retired or foreign identities', () => {
    const tree = createOwnershipTree();
    const other = createOwnershipTree();

    const foreign = other.register(null);
    const root = tree.register(null);
    const child = tree.register(root);

    expectMissing(tree, foreign);
    expect(() => tree.register(foreign)).toThrow();

    tree.removeSubtree(root);

    expectMissing(tree, root);
    expectMissing(tree, child);

    expect(() => tree.register(root)).toThrow();
    expect(() => tree.register(child)).toThrow();

    const replacement = tree.register(null);
    const replacementChild = tree.register(replacement);

    expect(replacement).not.toBe(root);
    expect(replacementChild).not.toBe(child);

    expectMissing(tree, root);
    expectMissing(tree, child);

    expect(tree.has(replacement)).toBe(true);
    expect(other.has(foreign)).toBe(true);
  });

  it('OWN-H05: prevents external snapshots from corrupting state', () => {
    const tree = createOwnershipTree();
    const root = tree.register(null);
    const child = tree.register(root);
    const leaf = tree.register(child);

    const snapshots = [
      tree.find(child),
      tree.rootOf(leaf),
      ...tree.childrenOf(root),
      ...tree.ancestorsOf(leaf),
      ...tree.descendantsOf(root),
    ];

    for (const snapshot of snapshots) {
      if (snapshot === undefined) {
        throw new Error('Missing ownership snapshot.');
      }

      Reflect.set(snapshot, 'id', Symbol());
      Reflect.set(snapshot, 'parentId', null);
      Reflect.set(snapshot, 'depth', -100);
    }

    expect(tree.find(root)).toEqual({ id: root, parentId: null, depth: 0 });

    expect(tree.find(child)).toEqual({ id: child, parentId: root, depth: 1 });

    expect(tree.find(leaf)).toEqual({ id: leaf, parentId: child, depth: 2 });

    expect(tree.childrenOf(root).map((node) => node.id)).toEqual([child]);

    expect(tree.ancestorsOf(leaf).map((node) => node.id)).toEqual([child, root]);

    expect(tree.descendantsOf(root).map((node) => node.id)).toEqual([child, leaf]);

    expect(tree.removeSubtree(root)).toEqual([leaf, child, root]);
  });
});

describe('ownership tree reference model', () => {
  it.each([17, 2026, 97421])('matches an independent model using seed %i', (seed) => {
    const tree = createOwnershipTree();

    const model = new Map<OwnershipId, OwnershipId | null>();

    const retired = new Set<OwnershipId>();

    let state = seed;

    function next(max: number): number {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;

      return Math.floor((state / 4294967296) * max);
    }

    function children(id: OwnershipId): OwnershipId[] {
      return [...model.entries()].filter(([, parent]) => parent === id).map(([key]) => key);
    }

    function ancestors(id: OwnershipId): OwnershipId[] {
      const parent = model.get(id);

      if (parent === undefined || parent === null) {
        return [];
      }

      return [parent, ...ancestors(parent)];
    }

    function preorder(id: OwnershipId): OwnershipId[] {
      return [id, ...children(id).flatMap(preorder)];
    }

    function postorder(id: OwnershipId): OwnershipId[] {
      return [...children(id).flatMap(postorder), id];
    }

    function snapshot(id: OwnershipId): OwnershipNode {
      const parentId = model.get(id);

      if (parentId === undefined) {
        throw new Error('Unknown reference model identity.');
      }

      return {
        id,
        parentId,
        depth: ancestors(id).length,
      };
    }

    function choose(): OwnershipId {
      const keys = [...model.keys()];
      const id = keys.at(next(keys.length));

      if (id === undefined) {
        throw new Error('Cannot choose an empty identity.');
      }

      return id;
    }

    function verifyModel(): void {
      for (const id of model.keys()) {
        const parents = ancestors(id);
        const root = parents.at(-1) ?? id;

        expect(tree.has(id)).toBe(true);
        expect(tree.find(id)).toEqual(snapshot(id));
        expect(tree.rootOf(id)).toEqual(snapshot(root));

        expect(tree.childrenOf(id)).toEqual(children(id).map(snapshot));

        expect(tree.ancestorsOf(id)).toEqual(parents.map(snapshot));

        expect(tree.descendantsOf(id)).toEqual(preorder(id).slice(1).map(snapshot));
      }
    }

    for (let step = 0; step < 500; step++) {
      const shouldRegister = model.size === 0 || (model.size < 64 && next(100) < 70);

      if (shouldRegister) {
        const parent = model.size === 0 || next(4) === 0 ? null : choose();

        const id = tree.register(parent);

        expect(model.has(id)).toBe(false);
        expect(retired.has(id)).toBe(false);

        model.set(id, parent);
      } else {
        const target = choose();
        const expected = postorder(target);

        expect(tree.removeSubtree(target)).toEqual(expected);

        for (const id of expected) {
          model.delete(id);
          retired.add(id);

          expectMissing(tree, id);
        }
      }

      verifyModel();
    }

    const roots = [...model.entries()].filter(([, parent]) => parent === null).map(([id]) => id);

    for (const root of roots) {
      const expected = postorder(root);

      expect(tree.removeSubtree(root)).toEqual(expected);

      for (const id of expected) {
        model.delete(id);
        retired.add(id);
      }
    }

    expect(model.size).toBe(0);

    for (const id of retired) {
      expectMissing(tree, id);
    }
  });
});
