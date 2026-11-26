import type { CollectionKey } from './resolve-navigation';
import type { ResourceHandle } from '../resources/resource-scope';

export interface CollectionEntry<TKey extends CollectionKey, TValue> {
  readonly key: TKey;
  readonly value: TValue;
}

export interface CollectionRegistration<TValue> extends ResourceHandle {
  update(value: TValue): void;
}

export interface CollectionRegistry<TKey extends CollectionKey, TValue> {
  register(key: TKey, value: TValue): CollectionRegistration<TValue>;
  find(key: TKey): CollectionEntry<TKey, TValue> | undefined;
  entries(): readonly CollectionEntry<TKey, TValue>[];
  reorder(keys: readonly TKey[]): void;
  clear(): void;
}

interface RegistrationActions<TValue> {
  update(value: TValue): void;
  remove(): void;
}

function createRegistration<TValue>(
  actions: RegistrationActions<TValue> | undefined,
): CollectionRegistration<TValue> {
  return {
    get disposed() {
      return actions === undefined;
    },
    update(value) {
      if (actions === undefined) throw new Error('Collection registration is disposed.');
      actions.update(value);
    },
    dispose() {
      const current = actions;
      actions = undefined;
      current?.remove();
    },
  };
}

/** Explicit ordering and registration identity; values remain caller-owned. */
export function createCollectionRegistry<TKey extends CollectionKey, TValue>(): CollectionRegistry<
  TKey,
  TValue
> {
  interface Entry {
    value: TValue;
    readonly handle: CollectionRegistration<TValue>;
  }
  let entries = new Map<TKey, Entry>();
  const snapshot = (key: TKey, entry: Entry): CollectionEntry<TKey, TValue> => ({
    key,
    value: entry.value,
  });
  return {
    register(key, value) {
      if (typeof key === 'number' && !Number.isFinite(key))
        throw new RangeError('Collection keys must be finite.');
      if (entries.has(key)) throw new Error('Duplicate collection key.');
      const handle = createRegistration<TValue>({
        update(next) {
          entry.value = next;
        },
        remove() {
          if (entries.get(key) === entry) entries.delete(key);
        },
      });
      const entry: Entry = { value, handle };
      entries.set(key, entry);
      return handle;
    },
    find(key) {
      const entry = entries.get(key);
      return entry === undefined ? undefined : snapshot(key, entry);
    },
    entries() {
      return Array.from(entries, ([key, entry]) => snapshot(key, entry));
    },
    reorder(keys) {
      if (keys.length !== entries.size) throw new Error('Reorder requires all registered keys.');
      const ordered = new Map<TKey, Entry>();
      for (const key of keys) {
        const entry = entries.get(key);
        if (entry === undefined || ordered.has(key))
          throw new Error('Unknown or duplicate reorder key.');
        ordered.set(key, entry);
      }
      entries = ordered;
    },
    clear() {
      for (const entry of entries.values()) entry.handle.dispose();
    },
  };
}
