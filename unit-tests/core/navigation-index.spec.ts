import { describe, expect, it } from 'vitest';
import {
  createNavigationIndex,
  resolveNavigation,
} from '../../projects/core/src/lib/collections/resolve-navigation';

describe('indexed navigation', () => {
  it('captures eligibility once and skips disabled positions in either direction', () => {
    const items = [
      { key: 1, eligible: true },
      { key: 2, eligible: false },
      { key: 3, eligible: true },
    ];
    const index = createNavigationIndex(items);
    items[1] = { key: 2, eligible: true };
    expect(index.resolve(1, 'next', false)).toBe(3);
    expect(index.resolve(3, 'previous', false)).toBe(1);
    expect(index.resolve(3, 'next', true)).toBe(1);
    expect(index.resolve(1, 'previous', false)).toBe(1);
    expect(index.resolve(2, 'next', false)).toBe(3);
    expect(index.resolve(2, 'previous', false)).toBe(1);
    expect(index.resolve(9, 'previous', false)).toBe(3);
    expect(resolveNavigation({ items, activeKey: 1, direction: 'next', wrap: false })).toBe(2);
  });
  it('validates duplicate keys and handles a large sparse collection', () => {
    expect(() =>
      createNavigationIndex([
        { key: 1, eligible: true },
        { key: 1, eligible: false },
      ]),
    ).toThrow();
    const index = createNavigationIndex(
      Array.from({ length: 100000 }, (_, key) => ({ key, eligible: key % 1000 === 0 })),
    );
    expect(index.resolve(1000, 'next', false)).toBe(2000);
    expect(index.resolve(99000, 'next', true)).toBe(0);
    expect(index.resolve(null, 'last', false)).toBe(99000);
  });
});
