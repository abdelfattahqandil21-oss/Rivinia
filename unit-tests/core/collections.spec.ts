import { describe, expect, it } from 'vitest';
import { createCollectionRegistry, resolveTypeahead } from '../../projects/core/src/public-api';
import type { TypeaheadOptions } from '../../projects/core/src/public-api';

describe('collection registration', () => {
  it('preserves explicit order and rejects invalid reorders atomically', () => {
    const registry = createCollectionRegistry<string, number>();
    registry.register('a', 1);
    registry.register('b', 2);
    expect(() => {
      registry.reorder(['b', 'b']);
    }).toThrow();
    expect(registry.entries().map((entry) => entry.key)).toEqual(['a', 'b']);
    registry.reorder(['b', 'a']);
    expect(registry.entries().map((entry) => entry.key)).toEqual(['b', 'a']);
  });
  it('does not allow stale registrations to mutate replacement entries', () => {
    const registry = createCollectionRegistry<string, number>();
    const first = registry.register('a', 1);
    const snapshot = registry.find('a');
    first.update(2);
    expect(snapshot?.value).toBe(1);
    expect(registry.find('a')?.value).toBe(2);
    registry.clear();
    expect(first.disposed).toBe(true);
    const second = registry.register('a', 3);
    first.dispose();
    expect(() => {
      first.update(4);
    }).toThrow();
    expect(registry.find('a')?.value).toBe(3);
    second.dispose();
    expect(registry.entries()).toEqual([]);
  });
  it('clears old registrations without affecting replacement values', () => {
    const registry = createCollectionRegistry<string, { label: string }>();
    const old = registry.register('a', { label: 'old' });
    registry.clear();
    const replacement = registry.register('a', { label: 'new' });
    expect(old.disposed).toBe(true);
    expect(() => {
      old.update({ label: 'stale' });
    }).toThrow('disposed');
    old.dispose();
    expect(registry.find('a')?.value.label).toBe('new');
    expect(replacement.disposed).toBe(false);
  });
  it('rejects duplicate and non-finite keys', () => {
    const registry = createCollectionRegistry<number, string>();
    registry.register(0, 'zero');
    expect(() => {
      registry.register(-0, 'duplicate');
    }).toThrow();
    expect(() => {
      registry.register(NaN, 'invalid');
    }).toThrow();
  });
});

const base: TypeaheadOptions<string> = {
  items: [
    { key: 'a', label: 'Cairo', eligible: true },
    { key: 'b', label: 'Córdoba', eligible: false },
    { key: 'c', label: 'Crete', eligible: true },
    { key: 'd', label: 'Alexandria', eligible: true },
  ],
  activeKey: null,
  input: 'c',
  now: 100,
  timeoutMs: 500,
  previous: null,
  normalize: (text) => text.toLowerCase(),
};

describe('pure typeahead', () => {
  it('cycles repeated keys past disabled entries and wraps', () => {
    const first = resolveTypeahead(base);
    expect(first.key).toBe('a');
    const second = resolveTypeahead({
      ...base,
      activeKey: first.key,
      previous: first.state,
      now: 150,
    });
    expect(second.key).toBe('c');
    expect(
      resolveTypeahead({ ...base, activeKey: second.key, previous: second.state, now: 200 }).key,
    ).toBe('a');
  });
  it('extends a prefix from the active entry and resets after timeout', () => {
    const first = resolveTypeahead(base);
    const second = resolveTypeahead({
      ...base,
      activeKey: first.key,
      previous: first.state,
      input: 'a',
      now: 150,
    });
    expect(second.key).toBe('a');
    expect(second.state?.query).toBe('ca');
    expect(
      resolveTypeahead({
        ...base,
        activeKey: second.key,
        previous: second.state,
        input: 'a',
        now: 650,
      }).key,
    ).toBe('d');
  });
  it('lets the caller normalize Arabic labels and input', () => {
    const normalize = (text: string): string => text.replace(/[أإآ]/g, 'ا');
    expect(
      resolveTypeahead({
        ...base,
        items: [{ key: 'alex', label: 'الإسكندرية', eligible: true }],
        input: 'الا',
        normalize,
      }).key,
    ).toBe('alex');
  });
  it('returns no match without inventing an active key and rejects duplicate keys', () => {
    expect(resolveTypeahead({ ...base, input: 'z' }).key).toBeNull();
    expect(() =>
      resolveTypeahead({
        ...base,
        items: [
          { key: 'x', label: 'X', eligible: true },
          { key: 'x', label: 'Y', eligible: true },
        ],
      }),
    ).toThrow();
  });
});
