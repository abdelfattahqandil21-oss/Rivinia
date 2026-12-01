import '@angular/compiler';
import { signal } from '@angular/core';
import { tableColumn, type TableRowKey } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';
import { describe, expect, it } from 'vitest';

describe('local scale probes', () => {
  it.each([10_000, 100_000])(
    'filters and sorts %d loaded records before rendering one page',
    (size) => {
      interface Row {
        id: number;
        amount: number;
      }
      const source = Array.from({ length: size }, (_, id) => ({ id, amount: size - id }));
      const amount = tableColumn<Row>().accessor('amount', {
        header: 'Amount',
        sortable: true,
        filterable: true,
      });
      const rows = signal<readonly Row[]>(source);
      const timings: number[] = [];
      for (let run = 0; run < 3; run++) {
        const table = createTable(
          { rows, columns: signal([amount]), rowKey: signal<TableRowKey<Row>>('id') },
          {
            pagination: signal(true),
            pageSize: signal(100),
          },
        );
        const start = performance.now();
        table.setQuery({
          filters: { columnId: 'amount', operator: 'lte', value: size / 2 },
          sorting: [{ columnId: 'amount', direction: 'asc' }],
        });
        const view = table.view();
        timings.push(performance.now() - start);
        expect(view.total).toBe(size / 2);
        expect(view.rows).toHaveLength(100);
        expect(view.rows[0]?.row.amount).toBe(1);
        table.dispose();
      }
      process.stdout.write(
        JSON.stringify({ loadedRows: size, visibleRows: 100, filterSortMs: timings }) + '\n',
      );
    },
  );
});
