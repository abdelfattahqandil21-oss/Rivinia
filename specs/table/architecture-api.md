# Architecture and public API proposal

Status: PROPOSED

Target: 2.0.0-alpha.2

## Ownership and package shape

| Candidate entry | Responsibilities |
|---|---|
| `@rivinia/table` | Typed column declaration, row/column identity, public contracts and pure foundational behavior |
| `@rivinia/table/headless` | `createTable`, reactive query/state, interaction commands, no styled renderer |
| `@rivinia/table/ui` | `RiviniaTableComponent` (`rv-table`), native rendering, templates, pager composition |
| `@rivinia/table/data` | Optional guarded remote result/cache adapter, only if packed consumer measurements justify separate entry |
| Future optional capabilities | Grid navigation, editing, virtualization, export: isolate runtime where proven useful; do not create entries speculatively |

UI depends inward, never the reverse. Angular Core/Common and `@rivinia/core` are candidates for required dependencies; no runtime dependency on theme, i18n, select, menu, modal, datepicker, forms or http. Integration through consumer templates and optional adapters. Root must not eagerly import UI or optional data features. Final packaging needs approval and production artifact verification.

### TABLE-API-001: Minimal and generic API

MUST support simple rows + columns, typed accessors and custom templates. Reject invalid keys at compile time where possible. Never expose blanket `any` to consumers; heterogeneous column value types need an existential/erasure boundary internal to the factory.

**Acceptance:** strict Angular AOT fixtures with string, number, Date, boolean, computed columns; invalid key and invalid value callback fail compilation.

```ts
interface Mission {
  id: number;
  title: string;
  createdAt: string;
  status: 'open' | 'closed';
  cost: number;
}
const col = tableColumn<Mission>();
const columns = [
  col.accessor('title', { header: 'Mission', sortable: true, searchable: true }),
  col.accessor('cost', { header: 'Cost', align: 'end', format: value => value.toFixed(2) }),
  col.computed('label', { header: 'Label', accessor: row => `${row.id} — ${row.title}` }),
];
```

```html
<rv-table [rows]="missions()" [columns]="columns" rowKey="id" />
```

`tableColumn<T>()` is a proposed helper; direct `{ key, header }` shorthand should be investigated with strict template type checking. Do not ship two incompatible column models for headless/UI. Proposed public `TableColumn<T,V>` exposes readonly `id`, accessor, header, appearance/layout hints and feature configuration. Default id for key accessor = key; computed/display column requires explicit id. Unique nonempty column IDs. Read raw values for sort/filter, format only for presentation.

### TABLE-ID-001: Stable identity

Row key is a string/finite number, unique in the logical result domain. `rowKey` accepts a typed property or function. The original candidate inferred a valid `id` or fell back to reference tracking for display-only use. Batch 00 recommends an explicit stable key for the first slice. Decide supported key field types, empty strings and numeric edge cases before approval. Invalid/duplicate keys fail atomically for identity-dependent operations; diagnostic must not silently replace a key with its index.

**Acceptance:** reorder, filter, page, replace row objects and preserve stable ownership; duplicate/NaN/ambiguous identities fail.

### TABLE-ID-002: Coordinates and context

MUST distinguish identity `{rowId,columnId}` from zero-based logical row/column positions. Table instance is implicit in scoped context. `rowIndex` means page-local data row; `columnIndex` means visible logical data column (before span omission, excluding built-in utility columns); `absoluteRowIndex` nullable when unknown. DOM `cellIndex` is not the same in merged tables. Visual position and index display derive from `@for`/render model, not a persistent cell registry. Page number UI one-based; query pageIndex zero-based. No Excel address API initially; calculate on demand if proven necessary. Context snapshot at event start, resolve stable identity when operation commits; never use old index to mutate data.

**Acceptance:** sorting or inserting before edited row doesn't redirect edit; span-covered position resolves to anchor when needed.

```ts
interface TableCellContext<T, V> {
  readonly row: T;
  readonly rowId: TableRowId;
  readonly columnId: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly absoluteRowIndex: number | null;
  readonly value: V;
}
```

Materialize context only when a rendered template/event needs it. No eager N×C objects/signals/DOM references. Covered cells, headings and summaries have separate semantics; aggregate is read-only unless consumer supplies a mutation target.

### TABLE-API-002: Boolean or behavior callback

`false` or absent = feature disabled (unless explicitly documented otherwise); `true` = default behavior; function = consumer-owned replacement invoked once per logical intent, not comparator/predicate per row. A boolean expression is an ordinary value: `sortable: canSort() && !readOnly()`. No named custom method required. Do not use callback return type to guess whether it is a permission predicate, async action or comparator. If dynamic permission is needed use a separate explicit eligibility policy only when required; pure per-item accessors/predicates clearly named (e.g. `rowKey`, `format`, `rowState`, `span`).

```ts
type TableBehavior<C> = boolean | ((context: C) => void);
// proposed column-level types:
sortable?: TableBehavior<TableSortContext<T>>;
filterable?: TableBehavior<TableFilterContext<T>>;
// table-level:
searchable?: TableBehavior<TableSearchContext<T>>;
pagination?: TableBehavior<TablePaginationContext<T>>;
```

A handler may be an arrow or function, call HTTP, subscribe, use a service, or commit local logic. Default behavior MUST NOT also run. `void` means the table does not interpret arbitrary returns or subscribe automatically; Promise/Observable-returning loaders are a separate optional adapter design, not inferred. Exceptions thrown synchronously enter the guarded failure channel. Consumer is responsible for reporting terminal async outcome. Callbacks run outside computed/effect evaluation. Accepted state change and page reset precede dispatch as a single transaction. Invalid configurations leave query and result unchanged.

**Acceptance:** disabled does nothing; true sorts; callback counts once and runs no built-in sorting; callback can commit a result or fail; superseded callback cannot commit.

### TABLE-API-003: Query authority

Proposed simple ownership model: `[rows]` supplies a complete local dataset; `[load]` supplies a consumer-owned query handler for remote/externally processed results. A feature callback overrides dispatch for its triggering intent, receives the full immutable query, and can commit a result using the same context. No `sortingMode`/`filteringMode` per column required. In a local table true performs local transformation; with `load` true delegates query intent to the shared loader, without locally transforming server pages. This is an explicit proposal to resolve the tension between always-local true and paged data. One data owner at a time: remote initial data via optional `initialPage`, not simultaneous `[rows]` and `[load]` writers.

Batch 00 proposes requiring shared delegated mode for data-producing feature
callbacks. Validate the configuration before changing query state. The shared
loader must be able to realize every accepted full query, including active
custom rules on subsequent intents and refresh. A feature override is the sole
dispatcher for its intent. It may call the shared function itself once, using
the same context. The table never calls both. The original standalone local
callback model remains an alternative pending proof of how it handles source
changes and subsequent queries.

For delegated reads, choose the handler from the triggering intent once.
A programmatic patch affecting multiple concerns uses the shared loader once.
A valid cache hit completes the read before dispatch, so no handler runs.
Enable cache for overrides only if their results are interchangeable with
the shared loader for the same effective key. Query notifications observe
accepted normalized state and have no dispatch authority. Record exact
notification order and reentrancy before approval.

```ts
interface TableQueryContext<T> {
  readonly query: TableQuery;
  readonly signal: AbortSignal;
  readonly current: boolean; // live getter, not a captured boolean
  commit(result: TableResult<T>): boolean;
  fail(error: unknown): boolean;
  onCleanup(cleanup: () => void): void;
}
// specialized contexts add columnId/direction, filter, search or page details.
// commit/fail are terminal, false when stale; onCleanup binds an owned resource.
```

```ts
readonly loadMissions = (ctx: TableQueryContext<Mission>) => {
  const sub = this.api.list(ctx.query).subscribe({
    next: page => ctx.commit({ kind: 'page', ...page }),
    error: error => ctx.fail(error),
  });
  ctx.onCleanup(() => sub.unsubscribe());
};
// column may specify sortable: ctx => this.loadMissions(ctx)
```

Handle synchronous observable completion and reentrant cleanup: registration after terminal state releases immediately; never retain cleanup. Guard commit and fail, do not permit direct external signal writes to bypass authority. No promise of canceling unmanaged application subscriptions. Cache works only for guarded results, not arbitrary external writes. Refresh uses shared handler; a local-only refresh reevaluates data, does not invent an API call.

**Acceptance:** Exercise conflicting source configuration, one dispatch per mixed patch, override followed by refresh and another intent, cache hit without dispatch, and synchronous completion with late cleanup registration.

### TABLE-API-004: Inputs, outputs and commands

Candidate inputs (grouped by concern, not all necessarily ship in first increment):

| Input | Type / proposed default |
|---|---|
| rows, columns, rowKey | readonly typed data and definitions, as above |
| load, initialPage | optional guarded query handler and initial result |
| tableId, caption | deterministic unique ID required when generated IDREFs needed; accessible caption/name |
| searchable, pagination | boolean or callback, disabled by default |
| pageSize | positive integer, proposed 20; pageSizeOptions consumer-configurable |
| cache | boolean or options, only for delegated query pages; see data-lifecycle |
| selectionMode | `none`/`single`/`multiple`, default none |
| rowState | pure callback returning row presentation state; default idle |
| appearance, density, headerAppearance | outline/comfortable/filled; see rendering |
| showIndex, striped, hoverable, stickyHeader | boolean, false |
| labels, locale | consumer labels; locale deterministic, default `en` proposal |
| animations | boolean, proposed true subject to reduced motion |

Column options: `id`, accessor/key, `header`, `sortable`, `filterable`, `searchable` (boolean participation flag distinct from table-level action), `format`, `align`, `width`, `minWidth`, `maxWidth`, `hidden`, `rowHeader`, `rowSpan`, `colSpan`, header grouping, `editable` (boolean or action callback for commit, not eligibility predicate); future `pinned`, `resizable`. Explicit role and semantics for each callback; no unrestricted generic config object.

Candidate state surface: readonly signal `state` with query, page result metadata, selection and load state; no parallel mutable input/model for the same property. Controlled synchronization, if admitted, must not emit user intents. UI exposes the same controller commands, not duplicated setter pairs. `createTable(options)` creates independent instance; manual headless owner calls `dispose()`; Angular UI binds disposal to DestroyRef.

| Method | Contract |
|---|---|
| `setQuery(patch)` | atomic query update; single dispatch; resets page when effective filter/search/sort changes unless explicitly set |
| `refresh()` | bypass cache; guarded reload or local recompute |
| `invalidateCache()` | evict result entries and supersede in-flight fetches; does not fetch until next navigation/refresh; preserve currently displayed data marked stale |
| `clearSelection()` | clear explicit selected keys |
| `resetState()` | restore documented initial state in one transaction; no implicit business mutations |
| `focusCell(address)` | UI only; resolves stable identity, false when not visible; no implicit server navigation |
| `dispose()` | headless terminal/idempotent; cancels resources, clears owned data; UI automatically handles destruction |

Page buttons call `setQuery({pageIndex})`; no aliases `setPage`/`goToPage`/`nextPage` unless evidence justifies. Editing commands, expansion commands and column state mutation APIs admitted with corresponding features, not automatically exported now. `refresh()`/query commands should report applied/failed/cancelled outcome or readonly state; exact async return signature requires approval.

Outputs (candidate): `queryChange` (post-normalization intent, one per transaction, notification only; never another implicit loader), `selectionChange` (IDs, user change only), `rowActivate`, `cellActivate`, `cellEdit` (commit request, old/new typed value and identity; notification versus callback ownership must not double execute), `rowAction` (action ID and row context). Retry calls refresh; no redundant event unless consumer needs interception. No initial user event on construction. For callback configuration, do not additionally execute business action via emitted event by default. Final event timing and model binding names validated in AOT tests.

**Acceptance:** Compile positive and negative binding and export fixtures, then verify event count and order, readonly state, and no duplicate action dispatch.

## Batch 00 API corrections for review

- Batch 01 candidate exports one typed declaration path and one native component.
  Use descriptive generic roles such as `TRow` and `TValue`. Keep type erasure
  internal and prove heterogeneous columns and negative fixtures through the packed
  package. Bind the template to a typed column descriptor to infer its value type.
  A string ID can identify a slot but does not itself convey the accessor type.
  Compare a typed directive input with an explicitly documented row-only slot.
- Keep read state readonly with one writer. Distinguish requested query from
  displayed result query. Defer two-way models, activate/action outputs, imperative
  focus and reset until demonstrated. Decide state/notification timing and command
  outcomes before exposing delegated commands. Prefer one edit dispatch path per
  commit. Distinguish row presentation state from cell draft and pending identity.
- Column `searchable` is a participation flag. Decide whether `editable` controls
  editor availability or commit dispatch. The current candidate mixes both.
  Preserve the boolean/replacement pattern for operations.
- Keep headless/UI dependency direction. Admit a public headless entry or separate
  data entry only when the use case and packed import/declaration proof support it.
  Compile-time isolation and consumer bundle isolation are separate checks.

## Core reuse and constraints

Relevant active Core exports: `createResourceScope`, `createLatestOperation`, `resolvePlatformContext`, `createOwnershipTree`, `createCollectionRegistry`, `resolveNavigation`/`createNavigationIndex`, `focusFirstEligible`, `revealInScrollContainer`, `scheduleAnimationFrame`, `scheduleTimeout`, `registerDocumentOverlay`, `connectFixedPosition`, `observeMediaQuery`, `observeElementVisibility`, `createDiagnosticTrace`.

Use only where needed. LatestOperation `.start()` supersedes synchronously; `.finish()` returns false for stale or finished handle, does not abort on success; `.cancel()` and `.dispose()` abort active work. ResourceScope `.own(cleanup)` returns disposable handle, scope disposal is terminal and aggregates cleanup failures; registration after dispose throws. Bind cleanup via an adapter that handles terminal registration and drains resources safely. Core does not implement generic page cache or Table coordinates. No Core additions authorized; consider only after multiple concrete consumers or demonstrated reusable problem. Table owns query semantics, spans, edit state, table keyboard navigation, cache keys and invalidation. Native HTML owns actual layout and semantic association.

## Batch 01 approved foundation

Owner approval recorded 2026-12-01 for TABLE-BATCH-01. This approval
covers the following slice of TABLE-API-001, TABLE-ID-001 and TABLE-ID-002.
The rest of this proposal remains proposed.

- `@rivinia/table` exports `tableColumn<TRow>()` and the types
  `TableColumn`, `TableCellContext`, `TableId` and `TableRowKey`.
  `accessor(key, options)` yields the property type and defaults the column
  ID to the property name. `computed(id, { header, accessor, rowHeader? })`
  yields the accessor return type. Both support an explicit row header.
- `@rivinia/table/headless` exports `createTable({ rows, columns, rowKey })`
  and `TableSource` and `TableSnapshot`. The sources are signals. The result
  has readonly `snapshot` and `error` signals. A snapshot contains identified
  row references and the ordered column descriptors.
- `@rivinia/table/ui` exports `RiviniaTableComponent` (`rv-table`) and
  `RiviniaTableCellDirective` (`ng-template[rvTableCell]`). Angular infers
  the row from `rows` and each template value from its bound column
  descriptor. A string ID by itself does not convey the value type.
- Require an explicit identity property or accessor. Row IDs are nonblank
  strings or finite numbers, including zero. Column IDs are nonblank strings.
  Preserve the original values, including surrounding whitespace on a
  nonblank string. Numeric and string IDs remain distinct. Missing, invalid
  and duplicate IDs reject the candidate. No generated identities or index
  fallback.
- Validate each candidate in linear passes using temporary sets. Derive
  indexes from the rendered order. No persistent identity lookup or
  per-logical-cell state is required. The native UI depends inward on
  headless and the declaration types. No separate data entry is admitted in
  this batch.

## Final implementation checkpoint

The owner accepted Batch 01 and authorized the remaining Table scope in
TABLE-FINAL. That authorization covers the implemented slices below.
This checkpoint records delivered contracts and does not change the
status of incomplete requirements.

| Entry point | Additional contracts |
| --- | --- |
| Root | Query, offset pagination, sort, recursive filter, handler/context/result types, coordinates, header path and typed edit options |
| Headless | Optional signal-based `TableQueryOptions`, bounded cache options, CSV serialization, numeric aggregation and expanded-tree projection |
| UI | Presentation and row state types, column state model, body grouping, selection and native edit outputs |

Headless retains the Batch 01 `snapshot` and `error`. `view` adds the
rendered row window, visible descriptors and offset metadata.
`query`, `status`, `loadError` and `cleanupError` are readonly signals.
Commands are `setQuery`, `refresh`, `invalidateCache` and `dispose`.
The component owns headless disposal via Angular DestroyRef.

Absent or false behavior disables that intent. For an accepted patch
with one distinct override, that override receives the whole query.
With several distinct overrides the shared loader handles the patch
once. A compound patch with competing overrides and no shared loader
is rejected. With no override, a configured shared loader handles the
patch or the local pipeline executes. A cache hit publishes without
invoking any handler. A feature callback can independently commit an
already-processed result. A later local intent uses the complete
input source when no handler owns the new operation.

Column definitions retain their Batch 01 descriptor identity through
layout and reorder. Functions in an `editable` column declaration must
supply a typed `parseEdit`. For default editing the component emits a
change request, and the consumer narrows the heterogeneous output by
column or value type before persisting it.

### Consumer-owned toolbar

The UI exports `RiviniaTableToolbarDirective` (`ng-template[rvToolbar]`) as a
context-free presentation slot. It is not a Table input and exposes no Table
state or commands. At most one slot is accepted. If supplied, it replaces the
built-in search markup; its template may contain multiple rows and arbitrary
consumer Angular controls. It does not dispatch query changes or requests.
Consumers that own business filters call their own services and replace
`rows`, while `loading` and `dataError` are presentation inputs. The optional
`load`/query pipeline remains a separate integration mode and is not invoked
by the toolbar slot.

### UI API inventory

- Sources and query: `rows`, `columns`, `rowKey`, `searchable`,
  `pagination`, `pageSize`, `locale`, `load`, `initialPage`, `datasetKey`,
  `cache`, and `queryChange`.
- Presentation and layout: `caption`, `tableId`, `showIndex`,
  `appearance`, `density`, `headerAppearance`, `striped`, `hoverable`,
  `stickyHeader`, `columnState`, `groupBy`, `footer`, `rowDetails`,
  `virtualization`, the descriptor-bound `rvTableCell`, and the
  context-free consumer-owned `rvToolbar` template slot.
- Interaction: `selectionMode`, `showPageSelection`, `selectionChange`,
  `rowState`, `pendingHidden`, `rowActions`, `rowEditing`, `cellEdit`,
  and `rowEdit`.
- Commands: `setQuery`, `refresh`, `invalidateCache`, `clearSelection`,
  and `setColumnState`. The column model also emits `columnStateChange`.


## Consumer-first API checkpoint

`externalPage: TableExternalPage | undefined` (root type) contains zero-based
pageIndex, pageSize, total and optional accepted sorting. It is incompatible
with managed `load`. `pageChange: TablePagination` and `sortChange: readonly
TableSort[]` express intent; only the consumer publishes accepted rows and
metadata. Headless accepts `externalPage` as an optional signal in
`TableQueryOptions`. Local processing remains opt-in and managed callbacks
retain the existing contract. `pageAnimation`, `refreshAppearance` and
`skeletonRowCount` control presentation; no business events from `rvToolbar`.
