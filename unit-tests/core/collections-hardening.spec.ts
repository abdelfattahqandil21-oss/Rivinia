import { describe, expect, it } from 'vitest';
import {
  createCollectionRegistry,
  createNavigationIndex,
  resolveNavigation,
  resolveTypeahead,
} from '../../projects/core/src/public-api';
import type {
  CollectionKey,
  CollectionRegistration,
  NavigationDirection,
  NavigationItem,
  TypeaheadOptions,
} from '../../projects/core/src/public-api';

function randomSource(seed: number): (max: number) => number {
  let state = seed;
  return (max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * max);
  };
}

function referenceNavigation(
  items: readonly NavigationItem<CollectionKey>[],
  active: CollectionKey | null,
  direction: NavigationDirection,
  wrap: boolean,
): CollectionKey | null {
  const eligible = items.filter((item) => item.eligible);
  const first = eligible[0]?.key ?? null;
  const last = eligible.at(-1)?.key ?? null;
  if (direction === 'first') return first;
  if (direction === 'last') return last;
  const position = items.findIndex((item) => item.key === active);
  const forward = direction === 'next';
  if (position === -1) return forward ? first : last;
  const candidates = forward ? items.slice(position + 1) : items.slice(0, position).reverse();
  const candidate = candidates.find((item) => item.eligible);
  if (candidate !== undefined) return candidate.key;
  if (wrap) return forward ? first : last;
  return items[position]?.eligible ? active : null;
}

describe('collection hardening', () => {
  it('COL-H01: maintains an independent ordered model under mixed operations', () => {
    const registry = createCollectionRegistry<number, number>();
    let model: { key: number; value: number; handle: CollectionRegistration<number> }[] = [];
    const random = randomSource(2026);
    for (let step = 0; step < 2500; step++) {
      const key = random(80);
      const entry = model.find((item) => item.key === key);
      switch (random(5)) {
        case 0:
          if (entry === undefined)
            model.push({ key, value: step, handle: registry.register(key, step) });
          else expect(() => registry.register(key, step)).toThrow();
          break;
        case 1:
          if (entry !== undefined) {
            entry.handle.update(step);
            entry.value = step;
          }
          break;
        case 2:
          if (entry !== undefined) {
            entry.handle.dispose();
            entry.handle.dispose();
            expect(entry.handle.disposed).toBe(true);
            model = model.filter((item) => item.key !== key);
          }
          break;
        case 3:
          model.reverse();
          registry.reorder(model.map((item) => item.key));
          break;
        default:
          if (step % 31 === 0) {
            registry.clear();
            expect(model.every((item) => item.handle.disposed)).toBe(true);
            model = [];
          }
      }
      expect(registry.entries()).toEqual(model.map(({ key: k, value }) => ({ key: k, value })));
      const expected = model.find((item) => item.key === key);
      expect(registry.find(key)).toEqual(
        expected === undefined ? undefined : { key, value: expected.value },
      );
    }
    registry.clear();
    expect(registry.entries()).toEqual([]);
  });
  it('COL-H02: reorders and clears 50,000 entries with stale handles retained', () => {
    const registry = createCollectionRegistry<number, number>();
    const handles = Array.from({ length: 50_000 }, (_, key) => registry.register(key, key));
    const keys = Array.from({ length: handles.length }, (_, key) => key).reverse();
    registry.reorder(keys);
    expect(registry.entries().map((item) => item.key)).toEqual(keys);
    expect(() => {
      registry.reorder(keys.map((key) => (key === 0 ? -1 : key)));
    }).toThrow();
    expect(registry.entries().map((item) => item.key)).toEqual(keys);
    registry.clear();
    expect(handles.every((handle) => handle.disposed)).toBe(true);
    const replacement = registry.register(0, 42);
    handles[0]?.dispose();
    expect(() => {
      handles[0]?.update(99);
    }).toThrow();
    expect(registry.find(0)?.value).toBe(42);
    replacement.dispose();
    expect(registry.entries()).toEqual([]);
  });
  it('COL-H03: separates numeric and string keys and preserves caller-owned values', () => {
    const registry = createCollectionRegistry<CollectionKey, { label: string }>();
    const value = { label: 'original' };
    registry.register(1, value);
    registry.register('1', { label: 'string' });
    const snapshot = registry.find(1);
    if (snapshot === undefined) throw new Error('Missing entry');
    Reflect.set(snapshot, 'key', 'changed');
    Reflect.set(snapshot, 'value', { label: 'replacement' });
    value.label = 'caller update';
    expect(registry.find(1)).toEqual({ key: 1, value });
    expect(registry.find(1)?.value).toBe(value);
    expect(registry.find('1')?.value.label).toBe('string');
    expect(registry.find('changed')).toBeUndefined();
  });
});

describe('navigation hardening', () => {
  it.each([17, 2026, 97421])('NAV-H01: matches linear reference for seed %i', (seed) => {
    const random = randomSource(seed);
    const directions: NavigationDirection[] = ['next', 'previous', 'first', 'last'];
    for (let iteration = 0; iteration < 300; iteration++) {
      const items = Array.from({ length: random(40) }, (_, key) => ({
        key: key % 2 === 0 ? key : String(key),
        eligible: random(4) === 0,
      }));
      const index = createNavigationIndex(items);
      const keys = [null, 'missing', ...items.map((item) => item.key)];
      for (const active of [
        keys[0] ?? null,
        keys[1] ?? null,
        keys.at(random(keys.length)) ?? null,
      ]) {
        for (const direction of directions) {
          for (const wrap of [false, true]) {
            const expected = referenceNavigation(items, active, direction, wrap);
            expect(index.resolve(active, direction, wrap)).toBe(expected);
            expect(resolveNavigation({ items, activeKey: active, direction, wrap })).toBe(expected);
          }
        }
      }
    }
  });
  it('NAV-H02: snapshots order and eligibility until explicitly rebuilt', () => {
    const items = [
      { key: 1, eligible: true },
      { key: 2, eligible: false },
      { key: 3, eligible: true },
    ];
    const index = createNavigationIndex(items);
    items.reverse();
    items.splice(1, 1, { key: 2, eligible: true });
    expect(index.resolve(null, 'first', false)).toBe(1);
    expect(index.resolve(1, 'next', false)).toBe(3);
    expect(createNavigationIndex(items).resolve(3, 'next', false)).toBe(2);
  });
  it('NAV-H03: repeatedly navigates a 100,000 item sparse index', () => {
    const index = createNavigationIndex(
      Array.from({ length: 100_000 }, (_, key) => ({ key, eligible: key % 100 === 0 })),
    );
    let active: number | null = null;
    for (let step = 0; step < 20_000; step++) {
      active = index.resolve(active, 'next', true);
      expect(active).toBe((step % 1000) * 100);
    }
  });
});

const base: TypeaheadOptions<string> = {
  items: [
    { key: 'a', label: 'Cairo', eligible: true },
    { key: 'b', label: 'Crete', eligible: true },
    { key: 'c', label: 'Alexandria', eligible: true },
  ],
  activeKey: null,
  input: 'c',
  now: 100,
  timeoutMs: 500,
  previous: null,
  normalize: (text) => text.trim().toLowerCase(),
};

describe('typeahead hardening', () => {
  it('TYPE-H01: resets at exact timeout and on clock regression', () => {
    const first = resolveTypeahead(base);
    for (const now of [600, 99]) {
      const result = resolveTypeahead({
        ...base,
        input: 'a',
        activeKey: first.key,
        previous: first.state,
        now,
      });
      expect(result.key).toBe('c');
      expect(result.state?.query).toBe('a');
    }
  });
  it('TYPE-H02: preserves state on empty normalized input and never selects disabled matches', () => {
    const first = resolveTypeahead(base);
    const result = resolveTypeahead({ ...base, input: '   ', previous: first.state, now: 300 });
    expect(result).toEqual({ key: null, state: first.state });
    expect(
      resolveTypeahead({ ...base, items: base.items.map((item) => ({ ...item, eligible: false })) })
        .key,
    ).toBeNull();
  });
  it('TYPE-H03: handles committed unicode fragments and prefix extension without mutating prior state', () => {
    const items = [
      { key: 'a', label: 'إسكندرية', eligible: true },
      { key: 'b', label: 'أسوان', eligible: true },
    ];
    const normalize = (text: string): string => text.replace(/[أإآ]/g, 'ا');
    const first = resolveTypeahead({ ...base, items, normalize, input: 'اس' });
    const second = resolveTypeahead({
      ...base,
      items,
      normalize,
      input: 'و',
      activeKey: first.key,
      previous: first.state,
      now: 200,
    });
    expect(first.state?.query).toBe('اس');
    expect(first.key).toBe('a');
    expect(second.state?.query).toBe('اسو');
    expect(second.key).toBe('b');
  });
  it('TYPE-H04: rejects invalid timing and numeric identities even with no match', () => {
    for (const now of [NaN, Infinity])
      expect(() => resolveTypeahead({ ...base, now })).toThrow(RangeError);
    for (const timeoutMs of [0, -1, NaN, Infinity])
      expect(() => resolveTypeahead({ ...base, timeoutMs })).toThrow(RangeError);
    expect(() =>
      resolveTypeahead({
        ...base,
        items: [{ key: Infinity, eligible: true, label: 'x' }],
        activeKey: null,
      }),
    ).toThrow(RangeError);
  });
});
