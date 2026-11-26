import type { Injector, Signal } from '@angular/core';
import type { Observable } from 'rxjs';

export type QueryKeyPart = string | number | boolean | null;
export type QueryKey = readonly QueryKeyPart[];
export interface QueryRetentionOptions {
  readonly staleTime: number;
  readonly gcTime: number;
}
export interface QueryDefinitionOptions<K extends QueryKey, T> {
  readonly load: (key: K) => Observable<T>;
  readonly retention?: QueryRetentionOptions;
  readonly timeoutMs?: number;
}
export interface RiviniaQueryDefinition<K extends QueryKey, T> {
  readonly load: (key: K) => Observable<T>;
  readonly retention: QueryRetentionOptions | undefined;
  readonly timeoutMs: number | undefined;
}
export type QueryState<T> =
  | { readonly status: 'idle' | 'loading' | 'released' }
  | { readonly status: 'success'; readonly data: T; readonly updatedAt: number }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'timed-out' };
export type QueryFetchDecision = 'started' | 'joined' | 'fresh' | 'capacity' | 'released';
export interface RiviniaQueryHandle<T> {
  readonly state: Signal<QueryState<T>>;
  fetch(): QueryFetchDecision;
  refresh(): QueryFetchDecision;
  invalidate(): void;
  release(): void;
}
export interface QueryRegistryOptions {
  readonly injector?: Injector;
  readonly maxEntries?: number;
  readonly maxInFlight?: number;
  readonly maxObservers?: number;
}
export interface RiviniaQueryRegistry {
  readonly entryCount: Signal<number>;
  readonly observerCount: Signal<number>;
  readonly pendingCount: Signal<number>;
  acquire<K extends QueryKey, T>(
    definition: RiviniaQueryDefinition<K, T>,
    key: NoInfer<K>,
  ): RiviniaQueryHandle<T>;
  clear(): void;
  dispose(): void;
}
