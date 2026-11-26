import { isPlatformBrowser } from '@angular/common';
import {
  computed,
  DestroyRef,
  inject,
  Injector,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import type { OperationResult } from '@rivinia/http/operation';
import { isDefinedQuery, validateQueryInteger } from './define-query';
import { encodeQueryKey, snapshotQueryKey } from './query-key';
import {
  createQueryEntry,
  createQueryObserver,
  detachQueryObserver,
  publishQueryState,
  type QueryEntry,
  type QueryEntryIndex,
  type QueryObserverRecord,
} from './query-entry';
import type {
  QueryFetchDecision,
  QueryKey,
  QueryRegistryOptions,
  RiviniaQueryDefinition,
  RiviniaQueryHandle,
  RiviniaQueryRegistry,
} from './query.types';

export function createRiviniaQueryRegistry(
  options: QueryRegistryOptions = {},
): RiviniaQueryRegistry {
  const maxEntries =
    'maxEntries' in options ? validateQueryInteger(options.maxEntries, 1, 1024) : 128;
  const maxInFlight =
    'maxInFlight' in options
      ? validateQueryInteger(options.maxInFlight, 1, Math.min(64, maxEntries))
      : Math.min(16, maxEntries);
  const maxObservers =
    'maxObservers' in options ? validateQueryInteger(options.maxObservers, 1, 4096) : 256;
  const injector = 'injector' in options ? options.injector : inject(Injector);
  const owner = injector.get(DestroyRef);
  if (owner.destroyed || !isPlatformBrowser(injector.get(PLATFORM_ID)))
    throw new Error('Query registry unavailable.');
  let scope: Injector | undefined = injector;
  let unregister: (() => void) | undefined;
  let disposed = false;
  let clearing = false;
  let creating = false;
  let registryGeneration = {};
  const buckets = new Map<object, Map<string, QueryEntryIndex>>();
  const entries = new Set<QueryEntryIndex>();
  // Insertion order is the deterministic final-release order.
  const inactive = new Set<QueryEntryIndex>();
  const counts = signal({ entries: 0, observers: 0, pending: 0 });

  // External callbacks (key accessors, DI and teardown) can change lifecycle state.
  function isUnavailable(): boolean {
    return disposed || clearing || creating || !scope;
  }

  function resetIdleOperation<T>(entry: QueryEntry<T>): void {
    if (!entry.pending && !entry.removed) entry.operation.reset();
  }

  function publishCounts(): void {
    let observers = 0;
    let pending = 0;
    for (const entry of entries) {
      observers += entry.observerCount;
      if (entry.pending) pending++;
    }
    counts.set({ entries: entries.size, observers, pending });
  }

  function getEntry<K extends QueryKey, T>(
    definition: RiviniaQueryDefinition<K, T>,
    encoded: string,
  ): QueryEntry<T> | undefined {
    // Only acquire inserts, under the same authenticated definition identity and key.
    return buckets.get(definition)?.get(encoded) as QueryEntry<T> | undefined;
  }

  function createEntry<K extends QueryKey, T>(
    definition: RiviniaQueryDefinition<K, T>,
    key: K,
    encoded: string,
  ): QueryEntry<T> {
    if (!scope || disposed || clearing) throw new Error('Query registry unavailable.');
    const generation = registryGeneration;
    creating = true;
    let entry: QueryEntry<T>;
    try {
      entry = createQueryEntry(definition, key, encoded, scope);
    } finally {
      creating = false;
    }
    if (isUnavailable() || registryGeneration !== generation) {
      entry.detach()();
      throw new Error('Query registry changed during entry creation.');
    }
    let bucket = buckets.get(definition);
    if (!bucket) {
      bucket = new Map();
      buckets.set(definition, bucket);
    }
    bucket.set(encoded, entry);
    entries.add(entry);
    return entry;
  }

  function removeEntry(entry: QueryEntryIndex): void {
    if (entry.removed) return;
    entries.delete(entry);
    inactive.delete(entry);
    const bucket = buckets.get(entry.definition);
    bucket?.delete(entry.encoded);
    if (bucket?.size === 0) buckets.delete(entry.definition);
    const cleanup = entry.detach();
    publishCounts();
    cleanup();
  }

  function evictInactive(): void {
    const oldest = inactive.values().next().value;
    if (!oldest) throw new RangeError('Query entry capacity exhausted.');
    removeEntry(oldest);
  }

  function reserveFetch<T>(entry: QueryEntry<T>): object {
    const generation = {};
    entry.generation = generation;
    entry.pending = true;
    publishQueryState(entry, { status: 'loading' });
    publishCounts();
    return generation;
  }

  function settleFetch<T>(
    entry: QueryEntry<T>,
    generation: object,
    result: OperationResult<T>,
  ): void {
    if (entry.removed || disposed || entry.generation !== generation) return;
    entry.pending = false;
    if (result.status === 'success')
      publishQueryState(entry, { status: 'success', data: result.data, updatedAt: Date.now() });
    else if (result.status === 'error') publishQueryState(entry, result);
    else if (result.status === 'timed-out') publishQueryState(entry, { status: 'timed-out' });
    else publishQueryState(entry, { status: 'idle' });
    publishCounts();
    // A completed operation must not retain a second copy of the display state.
    entry.operation.reset();
  }

  function startFetch<T>(entry: QueryEntry<T>, refresh: boolean): QueryFetchDecision {
    return untracked(() => {
      if (disposed || clearing || entry.removed || !entry.observerCount) return 'released';
      if (entry.pending && !refresh) return 'joined';
      const state = entry.state;
      if (
        !refresh &&
        state.status === 'success' &&
        entry.retention &&
        Math.max(0, Date.now() - state.updatedAt) < entry.retention.staleTime
      )
        return 'fresh';
      if (!entry.pending && counts().pending >= maxInFlight) return 'capacity';
      const generation = reserveFetch(entry);
      try {
        const execution = entry.operation.start(undefined);
        execution.result
          .then((result) => {
            untracked(() => {
              settleFetch(entry, generation, result);
            });
          })
          .catch((error: unknown) => {
            untracked(() => {
              settleFetch(entry, generation, { status: 'error', error });
            });
          });
      } catch (error) {
        settleFetch(entry, generation, { status: 'error', error });
      }
      return 'started';
    });
  }

  function invalidateEntry<T>(entry: QueryEntry<T>): void {
    untracked(() => {
      if (entry.removed || disposed || clearing) return;
      entry.generation = {};
      const pending = entry.pending;
      entry.pending = false;
      publishQueryState(entry, { status: 'idle' });
      publishCounts();
      // cancelAll allows a teardown to explicitly submit a new generation; reset
      // rejects submissions during reset and is only used without active work.
      if (pending) entry.operation.cancelAll();
      resetIdleOperation(entry);
    });
  }

  function scheduleCollection<T>(entry: QueryEntry<T>): void {
    if (entry.state.status !== 'success' || !entry.retention || entry.retention.gcTime === 0) {
      removeEntry(entry);
      return;
    }
    inactive.add(entry);
    entry.releasedAt = Date.now();
    const generation = {};
    entry.generation = generation;
    entry.timer = setTimeout(() => {
      if (!entry.removed && entry.generation === generation && !entry.observerCount)
        removeEntry(entry);
    }, entry.retention.gcTime);
    publishCounts();
  }

  function releaseObserver<T>(entry: QueryEntry<T>, observer: QueryObserverRecord<T>): void {
    untracked(() => {
      if (!entry.observers.delete(observer)) return;
      detachQueryObserver(observer);
      if (!entry.observerCount) scheduleCollection(entry);
      else publishCounts();
    });
  }

  function acquire<K extends QueryKey, T>(
    definition: RiviniaQueryDefinition<K, T>,
    key: NoInfer<K>,
  ): RiviniaQueryHandle<T> {
    return untracked(() => {
      if (isUnavailable()) throw new Error('Query registry unavailable.');
      const generation = registryGeneration;
      if (!isDefinedQuery(definition)) throw new TypeError('Invalid query definition.');
      const snapshot = snapshotQueryKey(key);
      const encoded = encodeQueryKey(snapshot);
      if (isUnavailable() || generation !== registryGeneration)
        throw new Error('Query registry unavailable.');
      if (counts().observers >= maxObservers)
        throw new RangeError('Query observer capacity exhausted.');
      let entry = getEntry(definition, encoded);
      if (
        entry &&
        entry.releasedAt !== undefined &&
        entry.retention &&
        Math.max(0, Date.now() - entry.releasedAt) >= entry.retention.gcTime
      ) {
        removeEntry(entry);
        entry = undefined;
      }
      if (!entry) {
        while (entries.size >= maxEntries) evictInactive();
        entry = createEntry(definition, snapshot, encoded);
      }
      const acquired = entry;
      inactive.delete(acquired);
      if (acquired.timer !== undefined) clearTimeout(acquired.timer);
      acquired.timer = undefined;
      acquired.releasedAt = undefined;
      // Only inactive successful entries have collection timers.
      if (!acquired.pending) acquired.generation = {};
      const observer = createQueryObserver(acquired.state);
      observer.actions = {
        fetch: (refresh) => startFetch(acquired, refresh),
        invalidate: () => {
          invalidateEntry(acquired);
        },
        release: () => {
          releaseObserver(acquired, observer);
        },
      };
      acquired.observers.add(observer);
      publishCounts();
      return observer.handle;
    });
  }

  function clear(): void {
    if (clearing) return;
    untracked(() => {
      clearing = true;
      registryGeneration = {};
      try {
        // All public handles and counters are detached before user teardown runs.
        const cleanups = [...entries].map((entry) => entry.detach());
        buckets.clear();
        entries.clear();
        inactive.clear();
        publishCounts();
        for (const cleanup of cleanups) cleanup();
      } finally {
        clearing = false;
      }
    });
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    scope = undefined;
    const release = unregister;
    unregister = undefined;
    try {
      clear();
    } finally {
      release?.();
    }
  }

  unregister = owner.onDestroy(dispose);
  return {
    entryCount: computed(() => counts().entries),
    observerCount: computed(() => counts().observers),
    pendingCount: computed(() => counts().pending),
    acquire,
    clear,
    dispose,
  };
}
