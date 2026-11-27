import { signal } from '@angular/core';
import type { CollectionKey } from '@rivinia/core';

/** Explicit instance-scoped, bounded history. Consumer owns persistence and authorization. */
export function createRiviniaSelectionHistory<TKey extends CollectionKey>(capacity = 5) {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100)
    throw new RangeError('History capacity must be 1–100.');
  const state = signal<readonly TKey[]>([]);
  return {
    recent: state.asReadonly(),
    record(key: TKey): void {
      if (typeof key !== 'string' && (typeof key !== 'number' || !Number.isFinite(key)))
        throw new Error('Invalid history key.');
      state.update((prior) => [key, ...prior.filter((item) => item !== key)].slice(0, capacity));
    },
    clear(): void {
      state.set([]);
    },
  };
}

/** Stable deduplicated priority projection. First priority group wins; unknown keys are ignored. */
export function prioritizeRiviniaOptions<T extends { readonly key: CollectionKey }>(
  options: readonly T[],
  groups: readonly (readonly CollectionKey[])[],
): readonly T[] {
  const byKey = new Map(options.map((option) => [option.key, option]));
  if (byKey.size !== options.length) throw new Error('Duplicate option key.');
  const result: T[] = [];
  for (const keys of groups)
    for (const key of keys) {
      const option = byKey.get(key);
      if (option !== undefined) {
        result.push(option);
        byKey.delete(key);
      }
    }
  return [...result, ...byKey.values()];
}
