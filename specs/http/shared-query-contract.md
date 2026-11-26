# HTTP H04 — Optional bounded shared reads

Status: separately proposed. H02/H03 approval does NOT admit H04. Owner must explicitly authorize H04 after reviewing H02/H03 Build evidence and this contract. If no authorization, leave /query absent, record conditional HTTP-QRY obligations as deferred; do not advertise them. This narrows [architecture-design.md](architecture-design.md). No operation calls use shared registry automatically. No stale-while-revalidate, optimistic updates, server persistence, background refetch, global provider, network policy or automatic invalidation. Observable-native and manual fetch, browser only. Native httpResource remains recommended for SSR reads. The term query here is data identity, not HTTP QUERY verb.

## Files and public contracts

`projects/http/src/query/public-api.ts`, `query.types.ts`, `define-query.ts`, `query-key.ts`, `create-query-registry.ts`, `query-entry.ts`. Tests `unit-tests/http/query-key.spec.ts`, `query-registry.spec.ts`. `query-key.ts` internal `encodeQueryKey`, `snapshotQueryKey`. `query-entry.ts` internal `QueryEntry`, `createQueryEntry`, `QueryObserverRecord` as needed. No other entry point imports query. Query may depend on public /operation runtime for first-final-result and cancellation; never duplicate scheduler or modify Core.

```ts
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
  acquire<K extends QueryKey, T>(definition: RiviniaQueryDefinition<K,T>, key: NoInfer<K>): RiviniaQueryHandle<T>;
  clear(): void;
  dispose(): void;
}
export declare function defineRiviniaQuery<K extends QueryKey,T>(options: QueryDefinitionOptions<K,T>): RiviniaQueryDefinition<K,T>;
export declare function createRiviniaQueryRegistry(options?: QueryRegistryOptions): RiviniaQueryRegistry;
```

`defineRiviniaQuery` validates loader, timeout and retention; freezes shallow definition and copied retention; no side effects. Registry uses definition object identity, not function name/hash/URL. Accept definitions returned by factory only (private WeakSet of definitions, no strong global map); structural lookalikes rejected at runtime. Key snapshots primitives in frozen array, length 0..16, each string <=256 UTF-16 code units, numbers finite safe integers, normalize -0 to 0, reject holes/undefined/objects/symbols/bigint/functions/NaN/Infinity. `JSON.stringify` validated primitive tuple is canonical; no hash collision from string/number/bool/null differences. Reject invalid inputs before acquiring resources. Never include auth tokens/credentials in keys; consumer supplies opaque tenant/user/locale scope or separate registry. Keys never logged or persisted. Data is held by reference, not cloned/frozen; consumers treat as immutable. Bounds are entry/observer/work counts, not byte limits.

Default maxEntries 128 (1..1024); maxInFlight 16 (1..min(maxEntries,64), default min(16,maxEntries)); maxObservers 256 (1..4096). All finite safe integers. Retention disabled by default: never reuse completed value as cache hit. Retention explicitly `{staleTime,gcTime}` both integers 0..2147483647, gcTime must >= staleTime, staleTime zero means always stale. GC measured from final release, not successful fetch. Staleness measured from successful final result. Use `Date.now` timestamps, negative elapsed clamped to zero; no stale timers/refetch, only retention expiry timer for inactive successful entry. Timers cancelled on reacquire/clear/dispose, generation guarded. Active handle may display last success even if retention disabled, but next `fetch` must start a new source. Last release drops entry immediately unless opted retention, gcTime>0 and success; errors/loading/idle never retained. Acquire no I/O; active matching entry reused. Capacity: evict oldest inactive retained entry (release ordinal, deterministic) until room, never active entry; if none throw RangeError before allocating handle. Observer count max, disposed acquire throws. No automatic eviction of active observers. No unbounded maps; remove empty definition bucket and per-entry metadata.

`fetch()` returns joined if same entry pending, fresh only when explicit retention enabled and success age < staleTime; otherwise starts new load if capacity permits, clears old display, publishes loading; capacity failure leaves state unchanged. `refresh()` ignores freshness and cancels/supersedes same entry in-flight generation; capacity slot already owned can be reused, no temporary overflow; if no existing slot and capacity full returns capacity without changing state. One request per generation, no queued loads, no automatic retries. `invalidate()` cancels pending entry, increments generation, clears data to idle, never refetches. Other active observers see same state. `release()` detaches only that observer; its signal becomes released with no stored data/reference, all methods inert/released. Last release cancels pending before dropping entry; no late publish. Registry `clear()` marks clearing, releases all handles permanently, cancels all sources, timers, empties maps and counts; reentrant acquires rejected until clear returns. `dispose()` terminal, same cleanup plus DestroyRef unregister and release injector references. Reentrant new calls from loader/teardown respect reservation and generation; no user factory until registry state has reserved counts/generation. If entry uses operation, create with explicit injector captured by registry, `switch`, timeout optional, no retained display, use typed `start(key)` and observe result; generation check before publication. Promise settlement microtask allowed; counts include until processed, do not publish after clear/release/new generation. Do not create operation per observer. On entry deletion dispose its operation. Avoid closures retaining entries in released handles. Owner disposal during execution prevents future publication. Factory and subscribe untracked; no hidden reactive reads. Error result raw, timed-out distinct, cancelled generations do not publish errors. On active refresh that supersedes, all active observers switch to new generation. No per-fetch Promise; shared state is authoritative (individual outcomes are operation use case). No automatic retries, stale/refocus/reconnect effects, mutation linkage, background work or security guarantee if consumers omit scope. Registry creation requires browser injection context or explicit Injector and refuses server/destroyed owner. No global cache or localStorage.

Private names: `getEntry`, `createEntry`, `reserveFetch`, `startFetch`, `settleFetch`, `invalidateEntry`, `releaseObserver`, `scheduleCollection`, `removeEntry`, `evictInactive`, `clear`, `dispose`, `publishCounts`; exact internal representation free within these responsibilities. Do not invent new public features.

H04 acceptance requires tests in [implementation-acceptance.md](implementation-acceptance.md); strict Angular build, package isolation, no SSR activation, and owner review before marking implementation complete. Behavioral campaign remains Test.
