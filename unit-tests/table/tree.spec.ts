import '@angular/compiler';
import { flattenTableTree } from '@rivinia/table/headless';
import { describe, expect, it } from 'vitest';

interface Row {
  readonly id: number;
  readonly children: readonly Row[];
}

describe('consumer-owned tree rows', () => {
  it('flattens expanded branches in stable preorder and derives visible depths', () => {
    const leaf: Row = { id: 3, children: [] };
    const child: Row = { id: 2, children: [leaf] };
    const root: Row = { id: 1, children: [child] };
    const tree = flattenTableTree([root], 'id', (row) => row.children, new Set([1]));
    expect(tree.rows).toEqual([root, child]);
    expect([...tree.details]).toEqual([
      [1, { depth: 0, expandable: true }],
      [2, { depth: 1, expandable: true }],
    ]);
  });

  it('rejects duplicate visible identities without relying on position', () => {
    const child: Row = { id: 1, children: [] };
    const root: Row = { id: 1, children: [child] };
    expect(() => flattenTableTree([root], 'id', (row) => row.children, new Set([1]))).toThrow(
      'duplicate',
    );
  });
});
