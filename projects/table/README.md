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
Theme tokens are optional. Use normal `dir` on the host or an ancestor.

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
