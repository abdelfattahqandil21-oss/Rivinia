import { signal, type Injector, type WritableSignal } from '@angular/core';
import { createRiviniaOperation, type RiviniaOperation } from '@rivinia/http/operation';
import type {
  QueryFetchDecision,
  QueryKey,
  QueryRetentionOptions,
  QueryState,
  RiviniaQueryDefinition,
  RiviniaQueryHandle,
} from './query.types';

interface ObserverActions {
  fetch(refresh: boolean): QueryFetchDecision;
  invalidate(): void;
  release(): void;
}
export interface QueryObserverRecord<T> {
  readonly state: WritableSignal<QueryState<T>>;
  readonly handle: RiviniaQueryHandle<T>;
  actions: ObserverActions | undefined;
}

export function createQueryObserver<T>(initial: QueryState<T>): QueryObserverRecord<T> {
  const state = signal(initial);
  const record: QueryObserverRecord<T> = {
    state,
    actions: undefined,
    handle: {
      state: state.asReadonly(),
      fetch: () => record.actions?.fetch(false) ?? 'released',
      refresh: () => record.actions?.fetch(true) ?? 'released',
      invalidate: () => record.actions?.invalidate(),
      release: () => record.actions?.release(),
    },
  };
  return record;
}

export function detachQueryObserver<T>(observer: QueryObserverRecord<T>): void {
  observer.actions = undefined;
  observer.state.set({ status: 'released' });
}

// Type-erased registry index. Typed payloads never pass through this interface.
export interface QueryEntryIndex {
  readonly definition: object;
  readonly encoded: string;
  readonly observerCount: number;
  pending: boolean;
  generation: object;
  removed: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
  releasedAt: number | undefined;
  detach(): () => void;
}
export interface QueryEntry<T> extends QueryEntryIndex {
  readonly operation: RiviniaOperation<undefined, T>;
  readonly retention: QueryRetentionOptions | undefined;
  readonly observers: Set<QueryObserverRecord<T>>;
  state: QueryState<T>;
}

export function createQueryEntry<K extends QueryKey, T>(
  definition: RiviniaQueryDefinition<K, T>,
  key: K,
  encoded: string,
  injector: Injector,
): QueryEntry<T> {
  const operation = createRiviniaOperation<undefined, T>({
    injector,
    concurrency: 'switch',
    execute: () => definition.load(key),
    ...(definition.timeoutMs === undefined ? {} : { timeoutMs: definition.timeoutMs }),
  });
  const observers = new Set<QueryObserverRecord<T>>();
  const entry: QueryEntry<T> = {
    definition,
    encoded,
    operation,
    retention: definition.retention,
    observers,
    get observerCount() {
      return observers.size;
    },
    state: { status: 'idle' },
    pending: false,
    generation: {},
    removed: false,
    timer: undefined,
    releasedAt: undefined,
    detach() {
      entry.removed = true;
      entry.pending = false;
      entry.generation = {};
      if (entry.timer !== undefined) clearTimeout(entry.timer);
      entry.timer = undefined;
      entry.releasedAt = undefined;
      for (const observer of observers) detachQueryObserver(observer);
      observers.clear();
      entry.state = { status: 'idle' };
      return () => {
        operation.dispose();
      };
    },
  };
  return entry;
}

export function publishQueryState<T>(entry: QueryEntry<T>, state: QueryState<T>): void {
  entry.state = state;
  for (const observer of entry.observers) observer.state.set(state);
}
