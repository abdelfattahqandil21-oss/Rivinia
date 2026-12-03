# @rivinia/table

Unreleased `2.0.0-alpha.2` candidate. The root declares typed columns,
`@rivinia/table/headless` provides signal-derived snapshots, and
`@rivinia/table/ui` renders native tables.

In a standalone component, add `RiviniaTableComponent` and
`RiviniaTableCellDirective` from `@rivinia/table/ui` to its imports and
expose `rows`, `name` and `columns` to its template.

```ts
import { tableColumn } from '@rivinia/table';

interface RecordRow {
  id: number;
  name: string;
  detail: { count: number };
}

const rows: readonly RecordRow[] = [{ id: 0, name: 'Cairo', detail: { count: 2 } }];
const column = tableColumn<RecordRow>();
const name = column.accessor('name', { header: 'Name', rowHeader: true });
const columns = [
  name,
  column.computed('count', { header: 'Count', accessor: (row) => row.detail.count }),
];
```

```html
<rv-table [rows]="rows" [columns]="columns" rowKey="id" caption="Records" showIndex>
  <ng-template [rvTableCell]="name" let-value="value">{{ value.toUpperCase() }}</ng-template>
</rv-table>
```

Pass a stable, unique row key and replace source arrays to signal changes.
The template descriptor must be the one included in the columns array.
When a replacement fails identity validation, the previous accepted data
remains visible with an error message.

## Usage levels and styling migration

### Level 1 — Native UI, consumer-owned records

Import the optional appearance once in global `styles.css` (or `styles.scss`).
The native table and its interactions work without the stylesheet; default
appearance, visual placeholders and page motion require it.

```css
@import '@rivinia/table/theme.css';
```

```ts
import { signal } from '@angular/core';
import { tableColumn } from '@rivinia/table';
import { RiviniaTableComponent } from '@rivinia/table/ui';

interface Order { id: number; customer: string; total: number }
const column = tableColumn<Order>();
const columns = [
  column.accessor('customer', { header: 'Customer', sortable: true }),
  column.accessor('total', { header: 'Total', sortable: true, align: 'end' }),
];
const rows = signal<readonly Order[]>([]);
const loading = signal(false);
```

Expose the values on your standalone component and import
`RiviniaTableComponent` there.

```html
<rv-table [rows]="rows()" [columns]="columns" rowKey="id" [loading]="loading()" />
```

Your service fetches the data. Replace the rows signal on success. Neither
`loading` nor the toolbar starts a request. Set `dataError` for failures and
handle `retry` if you expose retry behavior. Save changes via `cellEdit` or
`rowEdit`, then update the authoritative rows by ID. No managed cache,
query context, or imperative refresh is required.

### Level 2 — Local interactions

```html
<rv-table [rows]="rows()" [columns]="columns" rowKey="id"
  [searchable]="true" [pagination]="true" [pageSize]="20" />
```

Supply the complete collection. Local search and sortable column descriptors
work before page slicing. `rvToolbar` can replace the search UI with any
consumer-owned Angular template/component. Business filters remain external;
they can replace rows without changing the table query. Local query features
are optional and do not imply HTTP. Use `datasetKey` when changing to a logically
new dataset and selection/edit state should be reset.

### Level 3 — Controlled external page (recommended for server pagination)

```ts
import { signal } from '@angular/core';
import type { TableExternalPage, TablePagination, TableSort } from '@rivinia/table';

// Inside the component, with Order defined as above:
readonly result = signal<{ rows: readonly Order[]; page: TableExternalPage }>({
  rows: [], page: { pageIndex: 0, pageSize: 20, total: 0 },
});
readonly loading = signal(false);
readonly error = signal<unknown>(undefined);

// Methods called from the template. The consumer's request pipeline is responsible
// for cancellation/latest-result checks, filters, and persistence.
loadPage(page: TablePagination): void {
  this.requestPage(page, this.result().page.sorting ?? []);
}
changeSort(sorting: readonly TableSort[]): void {
  this.requestPage({ pageIndex: 0, pageSize: this.result().page.pageSize }, sorting);
}
acceptPage(rows: readonly Order[], page: TableExternalPage): void {
  this.result.set({ rows, page });
  this.loading.set(false);
}
```

`requestPage` above is an application method (not a library API). Implement it
using your own HttpClient / RxJS pipeline, e.g. `switchMap` with error handling
and teardown. Accept only the current response. On an error, keep or replace
your result deliberately and set the error/loading signals.

```html
<rv-table [rows]="result().rows" [externalPage]="result().page"
  [columns]="columns" rowKey="id" [loading]="loading()" [dataError]="error()"
  (pageChange)="loadPage($event)" (sortChange)="changeSort($event)" />
```

External metadata is the **accepted** page, not the in-flight request.
Publish rows and metadata atomically. `pageIndex` is zero-based; `pageSize`
is positive; `total` is the nonnegative total record count. The accepted page
index must be valid for the total (0 for empty datasets); no more than one
page of rows may be supplied. Clamp or reload after deletions in the consumer.
Sort order is reported through `sorting` and is never applied again locally.
The page controls are enabled by `externalPage` itself; do not add `[load]`.
Built-in search is suppressed in this mode; use your own toolbar if needed.
One navigation action emits one `pageChange`; it does not optimistically
advance the displayed page. Sort emits only `sortChange`; decide the desired
page in the consumer. A page-size request resets page index to zero.
`setQuery()` and `refresh()` return false in this mode. External mode is intended
as a stable configuration per table instance; recreate the instance if switching
between managed and external data ownership. It does not add an HTTP dependency.

### Level 4 — Advanced managed query (existing opt-in API)

The existing `load`/`TableQueryHandler`, `initialPage`, query callbacks and
bounded cache are available for applications that deliberately delegate the
request lifecycle to Table. Only this level uses the managed `context.commit`,
`context.fail`, `context.onCleanup`, cache invalidation and managed refresh
protocol described below. Do not combine it with `externalPage`.

### Level 5 — Headless, no UI or CSS import

```ts
import { DestroyRef, inject, signal } from '@angular/core';
import { tableColumn } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';

interface Row { id: number; name: string }
// Inside an Angular owner:
readonly rows = signal<readonly Row[]>([]);
readonly columns = signal([tableColumn<Row>().accessor('name', {
  header: 'Name', sortable: true,
})]);
readonly rowKey = signal<'id'>('id');
readonly state = createTable({ rows: this.rows, columns: this.columns, rowKey: this.rowKey });

constructor() {
  inject(DestroyRef).onDestroy(() => this.state.dispose());
}
```

Render `state.view().rows`, `state.view().columns`, or `state.snapshot()` in
any UI. The headless owner controls teardown; `createTable()` also accepts
optional signal-based query settings and `externalPage` metadata. External
mode exposes the accepted page without a second sort/filter/page pass.
`exportTableCsv`, `flattenTableTree` and `aggregateTableRows` are standalone
headless utilities; they do not require `RiviniaTableComponent`.

### Theme cascade: CSS only

Use a single global stylesheet and declare the application's layer order
**before** imports. For example (Tailwind v4, Bootstrap optional):

```css
@layer bootstrap, theme, base, rivinia-theme, rivinia-adapter,
  rivinia-consumer-tokens, rivinia-table-structure, rivinia-table, components, utilities, app;
@import 'bootstrap/dist/css/bootstrap.css' layer(bootstrap);
@import 'tailwindcss';
@import '@rivinia/theme/theme.css';
@import '@rivinia/theme/bootstrap-mapping.css';
@import '@rivinia/table/theme.css';

@layer app {
  rv-table.orders {
    --rv-table-header-bg: var(--rv-color-primary, #004578);
    --rv-table-page-motion-duration: 200ms;
    --rv-table-radius: 8px;
  }
  rv-table.orders .rv-table-page-button { border-radius: 50%; }
}
```

Omit packages that are not installed. The Bootstrap adapter is activated by
`data-rv-adapter="bootstrap"` and `data-bs-theme="light"` or `"dark"` on an
appropriate theme scope; use the existing Theme adapters rather than detecting
frameworks in TypeScript. Consumer token mappings can also be declared directly.
The existing Rivinia theme layers retain their names. Later declared layers win
for ordinary declarations on the same element; unlayered ordinary CSS wins
against layered ordinary CSS. `!important` has different cascade rules and
reverses layer order; Rivinia Table does not use it. Custom properties set on
nearer elements can override inherited values independently of layer order.

The appearance uses native `@scope (rv-table) to (rv-table)` and the internal
`data-rv-table-part` marker to prevent styling nested tables and projected
controls. Use browsers that support CSS scope (the three-browser gate verifies
this on the workspace Playwright versions). Application overrides can use the
public classes below. Core native layout, sticky/pinned positioning, minimum
control dimensions, alignment and virtual geometry remain in encapsulated
component CSS. Overriding those invariants directly can break behavior; use
inputs and geometry tokens where provided. Sticky/pinned background fallbacks
remain in `rivinia-table-structure` for legibility without the default theme. No runtime CSS
loader or framework dependency is introduced. Default styling must be imported
explicitly after upgrading from the previous alpha candidate.

### Motion and loading contract

- `pageAnimation` defaults to true; `[pageAnimation]="false"` disables page motion.
- The initial accepted page is static. Next/Previous/numbered page navigation
  animates the body only, after acceptance; the toolbar, caption, headers and
  pagination remain stable. RTL reverses the directional reveal. The body is never translated, so page
  motion does not create horizontal scroll overflow. Sticky/pinned bodies fade only. No timer delays data or forces fake loading.
- Local pagination never shows a skeleton solely for navigation. Remote/controlled
  in-flight loading retains accepted rows by default. Use
  `refreshAppearance="skeleton"` to replace the body during refresh; the configured
  `loadingAppearance`/`loadingTemplate` still determines its presentation.
- Initial loading defaults to skeletons; one per visible column and control
  column. Placeholder rows follow the page size up to 100, or the accepted unpaged
  row count (5 if unknown), or `skeletonRowCount` (clamped 1–100). First load uses
  the native column layout and density; after accepted flat paged rows (or opted-in
  unpaged skeleton refresh), Table samples at most eight row heights and first-row
  column width proportions. Subsequent placeholders reuse that numeric geometry
  for the same layout. It is an estimate, not a guarantee for arbitrary custom
  templates, wrapping after resize, grouping, merged cells or virtualization.
  Custom templates and CSS tokens remain available. Skeleton rows inherit normal
  row and stripe colors but do not respond to hover. Selected rows override hover
  and stripes. The old `--rv-table-row-highlight` remains a shared fallback.
- Reduced-motion preferences disable CSS page motion, pulse and spinner motion.
  No rows are recreated merely to animate; regular keyed rendering, editing and
  focus rules still apply.

**Public classes:** `.rv-table-toolbar`, `.rv-table-search-toolbar`,
`.rv-table-search`, `.rv-table-search-icon`, `.rv-table-pagination`,
`.rv-table-pagination-summary`, `.rv-table-pagination-controls`,
`.rv-table-page-size`, `.rv-table-page-navigation`, `.rv-table-page-button`,
`.rv-table-page-ellipsis`, `.rv-table-sort`, `.rv-table-editor`,
`.rv-table-loading-skeleton`, `.rv-table-spinner`.

The following component tokens use existing global-theme fallbacks where
applicable. See the distributed `theme.css` and structural CSS for exact values.

- `--rv-table-accent`
- `--rv-table-bg`
- `--rv-table-border-color`
- `--rv-table-cell-align`
- `--rv-table-cell-padding-block`
- `--rv-table-cell-padding-inline`
- `--rv-table-color`
- `--rv-table-control-bg`
- `--rv-table-control-border`
- `--rv-table-control-color`
- `--rv-table-control-height`
- `--rv-table-control-hover-bg`
- `--rv-table-control-radius`
- `--rv-table-density-padding`
- `--rv-table-error-color`
- `--rv-table-filled-bg`
- `--rv-table-focus-color`
- `--rv-table-font-family`
- `--rv-table-font-size`
- `--rv-table-group-bg`
- `--rv-table-header-align`
- `--rv-table-header-bg`
- `--rv-table-header-color`
- `--rv-table-line-height`
- `--rv-table-motion-duration`
- `--rv-table-muted`
- `--rv-table-page-active-bg`
- `--rv-table-page-active-border`
- `--rv-table-page-active-color`
- `--rv-table-page-motion-distance`
- `--rv-table-page-motion-duration`
- `--rv-table-page-motion-easing`
- `--rv-table-pending-opacity`
- `--rv-table-radius`
- `--rv-table-row-height`
- `--rv-table-row-bg`
- `--rv-table-row-stripe-bg`
- `--rv-table-row-hover-bg`
- `--rv-table-row-highlight` (legacy shared fallback)
- `--rv-table-search-icon-inset`
- `--rv-table-search-icon-size`
- `--rv-table-search-icon-gap`
- `--rv-table-selected-bg`
- `--rv-table-selected-color`
- `--rv-table-skeleton-bg`
- `--rv-table-skeleton-duration`
- `--rv-table-skeleton-height` (bar height)
- `--rv-table-skeleton-row-height` (optional geometry override)
- `--rv-table-skeleton-width` (bar width)
- `--rv-table-skeleton-radius`

## Local processing

Set `sortable: true` or `filterable: true` on participating columns.
Enable global search and offset paging with `[searchable]="true"` and
`[pagination]="true"`. Search includes visible scalar or date columns
unless a column opts out with `searchable: false`. Nested values can be
projected by a computed descriptor.

```ts
table.setQuery({
  search: 'cairo',
  filters: { columnId: 'count', operator: 'gte', value: 2 },
  sorting: [{ columnId: 'count', direction: 'desc' }],
  pagination: { pageIndex: 0, pageSize: 20 },
});
```

## Consumer-owned toolbar

Import `RiviniaTableToolbarDirective` from `@rivinia/table/ui` and place one
`ng-template[rvToolbar]` inside `rv-table` when the page needs business-specific
filters or actions.

```ts
import {
  RiviniaTableComponent,
  RiviniaTableToolbarDirective,
} from '@rivinia/table/ui';
```

```html
<rv-table
  [rows]="rows()"
  [columns]="columns"
  rowKey="id"
  caption="Missions"
  [loading]="loading()"
  [dataError]="error()"
>
  <ng-template rvToolbar>
    <div class="mission-filters">
      <div class="filter-row">
        <label>From date <input type="date" /></label>
        <label>To date <input type="date" /></label>
      </div>
      <div class="filter-row">
        <label>Inspector <select><option>All</option></select></label>
        <label>Mobile number <input type="tel" /></label>
        <label>Governorate <select><option>All</option></select></label>
      </div>
    </div>
  </ng-template>
</rv-table>
```

The slot is context-free and is rendered above, not inside, the native table.
It may contain any Angular controls and as many layout rows as the consumer
needs. Its presence replaces the built-in search toolbar, even if
`[searchable]="true"` is also set. Without the slot, `[searchable]="true"`
continues to provide the optional simple table search.

Rivinia does not interpret toolbar fields, provide filter schemas, choose
debounce intervals, issue requests, map API responses, or decide when filters
are applied. The consumer owns control state, validation, layout, debounce,
request cancellation, export actions and business rules. After an API response,
replace the consumer-owned `rows`; pass `loading` and `dataError` only when the
table should present those states. The toolbar does not mutate `TableQuery`,
call `load`, or emit a filter event. The existing `load` integration remains a
separate optional managed-query path; do not use it as a second owner for the
same request flow.

Only one `rvToolbar` template is allowed. Put multiple rows and controls inside
that single template. Give every interactive control an accessible label and
style its layout in the consumer application.

## Delegated processing and caching

Pass a complete local dataset to `rows`, or pass an empty typed array with
`load` and optionally `initialPage` for delegated data. The load handler
receives the entire query. Return a `page` for already sliced output or
`rows` for a complete already-processed result that still needs slicing.
Use `total` when it is known and `hasNext` to enable Next when it is unknown.

```ts
import type { TableQueryContext } from '@rivinia/table';

readonly load = (request: TableQueryContext<RecordRow>) => {
  const subscription = this.fetchRecords(request.query).subscribe({
    next: ({ rows, total, revision }) => {
      request.commit({ kind: 'page', rows, total, revision });
    },
    error: (error: unknown) => { request.fail(error); },
  });
  request.onCleanup(() => subscription.unsubscribe());
};

readonly overrideSearch = (request: TableQueryContext<RecordRow>) => {
  this.load(request);
};
```

Bind `[searchable]="overrideSearch"` to replace the search dispatcher.
Binding `true` uses the shared handler in delegated mode or the built-in
implementation in local mode. Use the guarded context for results.
Application state writes outside the context are consumer-owned.

## Pagination controls

The UI renders first/previous/numbered/next/last navigation when the result
includes a known `total`. A compact ellipsis window is used for long result
sets. When a delegated result omits `total`, Rivinia shows the current page
and enables Next only when `hasNext` is `true`; it never invents a page count.

`pageSizeOptions` defaults to `[10, 20, 50, 100]`. The active `pageSize` is
always included, even when it is not in that list. Changing the size resets
the page index to zero and goes through the same guarded query pipeline as
other pagination changes. Set `showPageSize` to `false` to hide the control.

The default page-size control is a native `<select>`. To render a select from
another library, provide a `TemplateRef` through `pageSizeTemplate`. Its
context contains `pageSize`, `options`, and `setPageSize(value)`, so the
consumer can adapt any control without adding a dependency to Rivinia.

```html
<ng-template
  #pageSizeControl
  let-pageSize="pageSize"
  let-options="options"
  let-setPageSize="setPageSize"
>
  <select [value]="pageSize" (change)="setPageSize($any($event.target).value)">
    @for (size of options; track size) {
      <option [value]="size">{{ size }}</option>
    }
  </select>
</ng-template>

<rv-table
  [rows]="rows"
  [columns]="columns"
  rowKey="id"
  [pagination]="true"
  [pageSize]="25"
  [pageSizeOptions]="[10, 25, 50, 100]"
  [pageSizeTemplate]="pageSizeControl"
/>
```

Use `paginationLabels` to localize the page navigation and result summary.
`searchLabel` and `searchPlaceholder` localize the search toolbar. All
pagination controls use logical layout and direction-aware navigation icons.

Managed pages default to an LRU cache of ten pages, at most 1,000 retained
row references, and a 30-second TTL. Pass `[cache]="false"` or override
`maxEntries`, `maxRows`, or `ttl` in milliseconds. Change `datasetKey`
when tenant, access, or dataset identity changes. A changed `datasetKey`
clears UI selection, expanded details and edit drafts; ordinary page,
sort and filter changes do not reset selection. Call `invalidateCache()`
after a successful external write, then `refresh()` to reconcile the
current page. External drift with unchanged total and revision cannot
always be detected.

## Reports and presentation

Use a unique `tableId` with grouped columns or rows. A column's
`headerPath` is an ordered array of `{ id, label }` groups. Define
`rowSpan` and `colSpan` on the anchor descriptor. Functions receive the
current logical row and column positions. Return one for unmerged cells.

```ts
const column = tableColumn<RecordRow>();
const count = column.computed('count', {
  header: 'Count',
  headerPath: [{ id: 'totals', label: 'Totals' }],
  accessor: (row) => row.detail.count,
  rowSpan: ({ rowIndex }) => rowIndex === 0 ? 2 : 1,
});
```

Use `footer` for native summary rows, `groupBy` to form unpaged row
groups, and `rowDetails` for expandable content. A detail template can
render an independent nested `rv-table`. Use `columnState` to persist
or restore ordered column IDs, visibility, pixel widths and logical
pinning through your own storage. Pinning requires explicit pixel
widths and is enabled only for flat, unmerged headers and bodies.

`appearance` supports outline, filled, underline, plain and grid.
`density` supports compact, comfortable and spacious. Striping, hover
highlighting, header style and sticky headers are independent options.
Theme tokens are optional. Import `@rivinia/table/theme.css` for the default appearance. Use normal `dir` on the host or an ancestor.

## Alignment and table perimeter

`cellAlign` sets the default alignment for body cells and defaults to `start`.
`headerAlign` independently sets the default alignment for header cells; when
omitted, it follows `cellAlign`. A column's `align` overrides the body default.
For headers, column `headerAlign` has highest priority, then the global
`headerAlign`, then the column's `align`, and finally `cellAlign`. All values
accept `start`, `center`, or `end`, so the same configuration works in RTL and
LTR layouts.

```html
<rv-table [rows]="rows" [columns]="columns" rowKey="id" cellAlign="center" />
```

```ts
const columns = [
  column.accessor('name', { header: 'Name', align: 'start' }),
  column.accessor('code', { header: 'Code' }), // inherits cellAlign
  column.computed('count', {
    header: 'Count',
    accessor: (row) => row.items.length,
    align: 'end',
    headerAlign: 'center',
  }),
];
```

For `outline`, `grid`, and `filled`, the border and rounded corners belong to
the native table itself. The top corners follow the first header row and the
bottom corners follow the final body row; search and pagination stay outside
the table frame. `plain` and `underline` remain borderless.

## Editing and row actions

Use `editable: true` with `(cellEdit)` for native editing. Double-click the
cell value, or focus the cell and press Enter or F2. Enter commits a valid
draft; Escape cancels it. A single pointer click does not start editing.
Interactive controls projected inside a cell retain their own interaction. An
`editable` callback with `parseEdit` replaces that output for the
column and receives inferred old and new values. `[rowEditing]="true"`
uses default-editable columns in a row editor and emits one `rowEdit`
array after validation. Handle persistence by row ID. Use `rowActions`
for custom operation buttons.

An active cell or row draft is preserved when the same record and column
descriptors are reordered. Replacing the record object (even with the same
ID), hiding or removing its row or edited column, marking the row deleting,
or covering the edited cell with a span cancels the stale draft without
emitting a change. A cancelled draft does not return on a later page visit.

For pessimistic deletion, return `'deleting'` from `rowState` until the
operation settles. For an optimistic presentation, supply a
`pendingHidden` set and remove the ID from the set on a definite
failure to reveal the row only if it remains in the current result.
Keep the source or loaded page authoritative during the mutation.

```ts
readonly pendingHidden = signal<ReadonlySet<number>>(new Set());

showPendingDeletion(id: number): void {
  this.pendingHidden.update((current) => new Set([...current, id]));
}

finishPendingDeletion(id: number): void {
  this.pendingHidden.update((current) => new Set([...current].filter((key) => key !== id)));
}
```

## Export, tree data and SSR

`exportTableCsv(rows, columns)` serializes the supplied scope.
`flattenTableTree(rows, rowKey, childrenOf, expanded)` projects visible
tree rows and depth metadata for consumer-rendered disclosure controls.
Use a local, unpaged source for hierarchical rendering. For summary values,
`aggregateTableRows(rows, select)` returns the count, sum, minimum,
maximum and average of finite operands.

Enable fixed-height virtualization for large, flat, read-only tables
with `[virtualization]="{ rowHeight: 32, viewportHeight: 320 }"`.
The native scroll region is keyboard-focusable. It retains visible rows
and overscan only. Variable row heights, spanning cells, grouped
headers and interactive virtual cells are outside this configuration.

For SSR, supply the same source and descriptors on the server and in
the browser. A remote `initialPage` can be passed from the request
context or transfer state. It prevents the component from starting a
duplicate first load during hydration. The Angular fixture includes a
native report with grouped headers, spans, a summary, selection, editing
and nested tables.


Cell and edit coordinates distinguish the visible logical `rowIndex`
from the zero-based `absoluteRowIndex` in the accepted query result.
Optimistically hidden rows and grouped presentation can change the
former without changing the latter. Span callbacks use the same
coordinate contract. Built-in row numbering remains presentation-based.
