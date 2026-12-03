# Data, query, cache and mutation lifecycle

Status: PROPOSED

Target: 2.0.0-alpha.2

## TABLE-QUERY-001: Query model and pipeline

```ts
type TableRowId = string | number;
type TableSort = { readonly columnId: string; readonly direction: 'asc' | 'desc' };
type TablePagination =
  | { readonly kind: 'offset'; readonly pageIndex: number; readonly pageSize: number }
  | { readonly kind: 'cursor'; readonly cursor: string | null; readonly pageSize: number };
interface TableQuery {
  readonly pagination: TablePagination | null;
  readonly sorting: readonly TableSort[];
  readonly filters: TableFilterExpression | null;
  readonly search: string;
}
type TableResult<T> =
  | { readonly kind: 'rows'; readonly rows: readonly T[] }
  | { readonly kind: 'page'; readonly rows: readonly T[]; readonly total?: number;
      readonly nextCursor?: string | null; readonly previousCursor?: string | null;
      readonly revision?: string | number };
```

Filter expression candidate: discriminated leaf `{columnId, operator, value}` or group `{operator:'and'|'or', children}`. Operators: eq/ne, contains/startsWith/endsWith, gt/gte/lt/lte, between, in/notIn, isNull/isNotNull; typed by value kind, not raw `any`. Consumer custom filter values require explicit serialization for caching. Date/time and number parsing rules, null ordering and locale must be deterministic and documented. Empty search no-op; only enabled searchable columns; normalize Arabic diacritics/tatweel/alef variants only under explicit locale policy, never modify source values. Stable sort, raw accessor values, numeric and date ordering not lexicographic; no mutation of consumer arrays. Default cycle none → asc → desc → none. Multi-sort ordered rules, single sort default. Unknown types require explicit behavior rather than arbitrary coercion.

Local pipeline: input → search/filter → sort → pagination → spans → render. `computed()` per dependency stage, no effect-based copy of state; no allocation if a disabled stage returns original reference. Immutable array updates are the consumer contract; no deep clone. Changing page must not rerun filtering/sorting. Selection/hover must not invalidate query stages. Grouping/aggregation/tree expansion are later additions; page unit (data rows versus groups) needs an explicit contract before admission.

Delegated query results are already query-resolved. A `page` result must never be sliced, filtered or sorted again by default. `rows` permits local pagination of the resolved dataset. No implicit client sorting over incomplete server results. Custom behavior composition follows the [public API proposal](architecture-api.md#table-api-003-query-authority).

**Acceptance:** instrument stages, test disabled fast paths, query reset once, no double pagination, and full query passed with callback.

## TABLE-QUERY-002: Pagination

Default pagination disabled, page size 20 when enabled (proposal). Page index zero-based; user numbering one-based. Offset known total = ceil(total / size), unknown total must not fabricate last page or jump availability. Validate integer page size/index and result metadata. Offset display number = pageIndex × pageSize + page-local index + 1; cursor global index unknown unless supplied. Cursor is opaque, sequential next/previous only unless consumer supplies jump support; do not derive cursor from index. Distinguish empty dataset from no matching results. Reset page/cursor when effective search/filter/sort changes; page-size change resets to first page proposal. Invalid page after deletion: clamp to last valid page and at most one corrective fetch for that result; no infinite retry loop. Initial load explicit via `load` after initialization or consumer initialPage; SSR initial snapshot policy below. Unknown total with empty final page needs explicit next/previous metadata.

**Acceptance:** boundary sizes 0/1/20/21, page size change, deletion of last row, cursor doesn't advance, unknown total and remote correction.

## TABLE-LIFE-001: Latest intent, not latest response

One current read operation per table; separate mutation authority per record/cell as appropriate. Every accepted read intent starts or supersedes authority BEFORE cache lookup, including cache hits, refresh and returning to a previous query. Invalidation retires the current read before eviction and does not dispatch. Propose treating unchanged normalized patches as no-ops while explicit refresh always starts a read. Use Core `createLatestOperation`; `finish()` grants single terminal commit. All rows, total, revision, error, loading and cache writes pass the same guard. Abort is cooperative, not a substitute for commit guard. No operation history. Settle only once. Loading/error state and results update atomically; stale failures cannot clear loading. Explicit retry starts new intent; no hidden automatic retry. Cache hits don't call load callback. Reject invalid result before commit; fail only current operation. Guard synchronous exceptions, reentrant callbacks and late cleanup registrations.

**Acceptance:** 1→2→cached 1, 1→2→3, sort while pending, old failure, old success, same query reused, cache invalidation during read, destruction while pending.

```ts
// Illustrative control flow; not final runtime implementation.
const op = latest.start();
if (!op.current) return;
const hit = readValidCache(key);
if (hit !== undefined) {
  if (op.finish()) publish(hit);
  return;
}
// dispatch selected consumer callback with guarded commit/fail/cleanup.
```

Before publication validate metadata, and recheck authority after any
consumer code. Core abort listeners can reenter synchronously even inside
`start()`. Publish terminal state before draining user cleanup, with no
further writes from that operation. Define cleanup-error reporting separately
from query outcome. Capture the requested query, normalized key and operation
at dispatch. Validate synchronous success followed by a throw, abort listener
starting a new query, reentrant cleanup starting a new query, and terminal
registration after synchronous subscription completion. Define the lifecycle
of handlers that never settle, including cancellation and explicit retry.

Request state proposal: `idle | loading | refreshing | ready | error`; loading initial/new page may use skeleton; refresh of SAME query may keep rows with indicator. Do not present Page 2 rows under Page 1 paginator while Page 1 is loading. If preserving previous results across different queries, label displayed query explicitly; default skeleton instead. Invalidate marks displayed data stale until refresh. No duplicate request on a valid cache hit. No implicit background prefetch.

## TABLE-CACHE-001: Bounded instance cache

Remote/delegated result caching only. Local pagination uses slices, not a page cache. Original candidate defaults to `cache: true`. Batch 00 recommends opt-in for guarded page loading with `maxEntries: 10`, `ttl: 30_000` ms, `maxRows: 1000` (all pending approval/measurement). `false` disables; object overrides caps. `Map` ordered by insertion, touch on hit, evict oldest until both entry and row limits met; oversize result renders without cache. Count limits are row references, not guaranteed byte caps. TTL measured since successful write, not last access; check on read, no timer per page. Validate finite positive configuration; zero limit disables cache. No failed/pending results cached. Cache only accepted current operations and immutable page snapshots; not DOM, contexts, closures, subscriptions or mutable consumer objects that can change without notification. No singleton, storage persistence or shared SSR cache.

Key includes all result-affecting inputs: canonical normalized pagination, search, ordered sort, filter expression, and consumer dataset/context identity if relevant (tenant/user/endpoint/locale). Preserve semantic array ordering; deterministic canonical object keys and typed values; dates explicit; reject unsupported/cyclic values or bypass cache with diagnostic. Never treat hash equality alone as result identity without collision protection. Key generation cost included in complexity. Consumer changing permissions/dataset/auth/endpoint MUST invalidate or recreate table; stale data never crosses these boundaries. TTL does not guarantee freshness. `Map.get` expected efficient, not a language-guaranteed constant bound.

**Acceptance:** 1→2→100→1 within capacity/TTL one request per unique query, expiration reload, eviction, row cap, distinct filter/sort/context keys, two isolated tables, no cache rebuild after destruction.

Additional approval criteria include a key-size bound or bypass policy,
explicit dataset/context fencing, and expiry boundary tests. Decide how stale
display is labeled after invalidation. Compare requested and displayed query
and snapshot metadata before hydration seeding. Specify a per-intent
corrective-fetch budget and a terminal state when the corrected page also
returns an incompatible total. Define total zero, unknown-total navigation
metadata, cursor cycles and cursor offsets before admitting their variants.

## TABLE-CACHE-002: External mutations and drift

For 20 missions ordered latest-first, page size 10: old P1 = 20…11, old P2 = 10…1. Insertion #21 makes new P1 = 21…12, P2 = 11…2, P3 = 1. Combining old P1 with new P2 duplicates #11. Do not hide duplicate rows automatically; that creates holes. A changed known total is a hint to invalidate cached pages for the affected query family (non-pagination query identity); equal total does not prove unchanged data. Optional collection-level revision for the same query family invalidates incompatible pages. Page-specific ETag is not a collection revision. If cross-page duplicate IDs are observed in an equivalent offset query family, optionally invalidate and diagnose, never claim all anomalies detectable. Avoid scanning all rows on each navigation unless measurements justify it.

Known insert/delete/update success invalidates all owned relevant query pages conservatively, cancels current reads BEFORE clearing, then refreshes current query when requested. If a mutation occurred outside the table, consumer calls invalidateCache()/refresh(); no automatic detection from unrelated API or user sessions. Unknown external changes can be detected only with communication or subsequent fetch; TTL is bounded staleness policy, not consistency proof. Backend may use stable unique sort (timestamp + ID), cursor/keyset or snapshot token for stronger semantics; cursor is not absolute snapshot guarantee. HTTP conditional requests optional in consumer transport (304 can reduce bytes, not necessarily DB load). No SignalR/WebSocket requirement.

**Acceptance:** cross-user insertion, equal-total delete+insert with changed revision, update moves rows across pages, stale in-flight response after invalidation, expired cache, duplicate diagnostic; no silent deduplication.

## TABLE-MUT-001: Consumer-owned mutations and presentation

No automatic CRUD API or mutation to original row objects. Consumer owns authorization, validation, HTTP, error messaging, optimistic/pessimistic policy and source updates. Stable row/cell identity, typed context, optional visual status. Proposed row state `idle | inserting | updating | deleting | error`; separate state for pending visibility if needed, not a forced business model field. `rowState: row => pending().get(row.id) ?? 'idle'`; `data-rv-state="deleting"` etc. Prefer consumer-owned sparse Map. State callback pure; not a permission guarantee. Pending row actions are disabled including keyboard, focus is restored predictably, no interaction with a leaving row. Default pessimistic (proposal): pending row stays with spinner until consumer removes it. Optimistic: consumer supplies visible rows or a separate hidden pending-ID projection; retain latest authoritative data, suppress only matching identity. Do not copy entire table for rollback, do not restore old index or whole old array over newer data. Recompute spans and visible position when visibility changes. Consumer decides when rollback is valid.

Success: update source/refresh, invalidate affected cache and supersede old reads, refill page from server and correct total. Definite failure: expose row again only if still in current query, show consumer error, restore eligible focus without stealing focus after navigation. Ambiguous timeout: revalidate before assuming rollback; HTTP cancel not proof that server did not execute. Concurrent writes on same row may conflict even with guarded UI reads; consumer/backend owns sequencing, version/ETag and idempotency. Independent rows may operate concurrently. Sparse state must be removed on settle/destroy. Do not auto-rollback consumer source.

**Acceptance:** deletion success/fail, timeout, navigation/filter/sort during deletion, parallel deletes, deletion of span anchor, last-row page correction, destruction pending.

## TABLE-MUT-002: Editing

Opt-in editable column. `TableCellEditContext<T,V>` extends cell context with old/new typed values, trigger and current session identity. Editor draft separate from committed value; Enter commit (not during IME composition), Escape cancel, explicit blur policy pending review. Consumer can use custom editor and parse/validate. Boolean true enables default editing UI and emits commit request; it does not invent a writer for computed/read-only values or mutate source. Callback replaces default commit dispatch, not edit UI unless configured via template. Pending save prevents duplicate same-session commit; no automatic update to merged covered cells. Mutation target determined explicitly for merged/grouped cells. Local/remote updates reconcile by stable identity; handle row removed while editing. Independent operations per row/cell, cleanup on settle and owner disposal.

**Acceptance:** typed numeric/date edits, parse failure, Enter/Escape, editor with nested overlay, stale response, reorder during edit, no accidental edit of different record.

## TABLE-LIFE-002: Resource disposal

Scope per instance, optional child operation scope only where lifetime differs. UI uses Angular DestroyRef; headless explicit terminal `dispose()`. Dispose authority before releasing data/cache, unsubscribe owned resources, clear timers/observers/overlays/DOM registries, row states, cached results and retained references. Handle cleanup failures without skipping remaining releases; never repopulate after destroy. `onCleanup` on a terminal operation invokes cleanup immediately; cleanup references retired on success/failure/cancel. No scope per cell by default. Consumer-owned unmanaged HTTP/subscriptions cannot be guaranteed by library; document obligation.

**Acceptance:** repeat create/destroy, late results, resource counters return to baseline, separate SSR requests, manual headless disposal idempotent.

## Batch 01 local source validation

The owner approved this local slice on 2026-12-01. Consumers own rows,
column descriptors and accessors. Replace arrays or descriptors to notify
the table of changes. Identity and value accessors are synchronous.

Treat the currently observed rows, columns and row key as one candidate.
Resolve and validate both identity sets before exposing a new snapshot.
The first invalid candidate produces an error and throws when the
snapshot is read. A later invalid candidate reports its error and keeps
the last valid snapshot. A valid replacement clears that error. Angular
evaluates this state lazily when a consumer reads it. This section admits
no query, remote, cache or mutation contracts.

## Final implementation checkpoint

The local pipeline has independent Angular computed stages for search,
filtering, sorting and page slicing. Each comparison criterion evaluates
its accessor once per row for a sort pass. Date comparison uses epoch
time and valid numeric values compare numerically. String comparison uses
Intl.Collator. Global search folds case in the configured locale. Invalid
or unsupported cell values are omitted from search and placed after
comparable values in sort. Nested values use an explicitly projected
computed column. Null tests also match missing values.

The delegated controller supports offset pages, complete delegated rows,
known or unknown totals and collection revisions. A new read uses Core
latest-operation. Terminal writes require the current handle. Cleanup
functions register with an operation resource scope, or execute immediately
when registered after settlement. Cleanup failures have their own signal.
Initial results can seed page zero. Headless loading is explicit. The UI
starts an unseeded load after the first browser render.

The remote cache defaults to ten entries, 1,000 retained row entries and
a 30-second lazy TTL. Zero limits disable storage. A key covers the query,
with separate owner fencing for the dataset key, handler, source rows,
column descriptors, row key and locale. Queries with keys over 16,384
characters bypass storage. A hit touches LRU order. A changed known total
or revision in the same query family clears incompatible cached data.
An invalid last page permits one corrective read. Complete delegated
rows are sliced locally. Pages are never processed twice.

Optimistic hiding is a view projection by stable ID. Data ownership and
mutation reconciliation stay with the consumer. Explicit invalidation
retires owned work. A changed source or dataset key prevents stale
publication immediately and fences the next dispatch. Consumers should
invalidate or refresh when changing those inputs to release active work
and request a matching result. No cursor paging or implicit global
mutation handling is implemented in this checkpoint.

### Hardening evidence

Candidate columns and row identities validate independently and still publish
an atomic snapshot. Column-only edits reuse accepted row identities.
Pagination compares unchanged criteria by reference and bypasses local key
serialization. Remote caching retains canonical keys for result ownership.
A terminal handler context severs its request callbacks and previous-result
reference while preserving stale-return and late-cleanup behavior.


## Consumer-owned external mode

The owner publishes rows and accepted page metadata together. A request does
not change the accepted page; consumer controls loading/error/race policy.
External page metadata is validated and rows are not processed again locally.
Changing rows directly reconciles local data, so cache invalidation and refresh
are not required outside managed mode. Mode is intended to be stable per owner.
