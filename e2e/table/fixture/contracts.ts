import { signal } from '@angular/core';
import { tableColumn, type TableColumn, type TableRowKey } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';

interface Row {
  id: number;
  title: string;
  active: boolean;
  detail: { count: number };
}

const column = tableColumn<Row>();
const title = column.accessor('title', { header: 'Title' });
const active = column.accessor('active', { header: 'Active' });
const detail = column.accessor('detail', { header: 'Detail' });
const id = column.computed('id', { header: 'ID', accessor: (row) => row.detail.count });
const rows = signal<readonly Row[]>([]);
const columns = signal([title, active, detail, id]);
const rowKey = signal<TableRowKey<Row>>('id');
const table = createTable({ rows, columns, rowKey });

const snapshot: readonly { readonly id: string | number; readonly row: Row }[] =
  table.snapshot().rows;
const numberColumn: TableColumn<Row, number> = id;
const booleanColumn: TableColumn<Row, boolean> = active;
const nestedColumn: TableColumn<Row, { count: number }> = detail;
const stringColumn: TableColumn<Row, string> = title;
export { snapshot, numberColumn, booleanColumn, nestedColumn, stringColumn };

// @ts-expect-error Missing model keys are rejected.
column.accessor('missing', { header: 'Missing' });
// @ts-expect-error String columns retain a string value type.
const wrongColumn: TableColumn<Row, number> = title;
export { wrongColumn };
column.computed('bad', {
  header: 'Bad',
  accessor: (row) => {
    // @ts-expect-error The callback receives the actual row type.
    return row.missing === undefined;
  },
});
// @ts-expect-error Boolean properties cannot identify rows.
createTable({ rows, columns, rowKey: signal('active' as const) });
// @ts-expect-error Accessors must return a valid ID type.
createTable({ rows, columns, rowKey: signal((row: Row) => row.detail) });
// @ts-expect-error An explicit key is required.
createTable({ rows, columns });
