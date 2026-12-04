import '@angular/compiler';
import { signal } from '@angular/core';
import { tableColumn, type TableRowKey } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';
import { expect, it } from 'vitest';

interface Row {
  readonly id: number;
  readonly label: string;
  readonly score: number;
  readonly department: string;
}

const column = tableColumn<Row>();
const label = column.accessor('label', { header: 'Label' });
const score = column.accessor('score', { header: 'Score', sortable: true });
const department = column.accessor('department', { header: 'Department', filterable: true });
const columns = [label, score, department];

function rows(size: number, suffix: string): readonly Row[] {
  return Array.from({ length: size }, (_, id) => ({
    id,
    label: `record ${String(id)} ${suffix}`,
    score: (id * 7919) % 9973,
    department: id % 2 ? 'Research' : 'Finance',
  }));
}

function fixture(sourceRows: readonly Row[]) {
  const data = signal(sourceRows);
  const table = createTable(
    {
      rows: data,
      columns: signal(columns),
      rowKey: signal<TableRowKey<Row>>('id'),
    },
    { searchable: signal(true), pagination: signal(true), pageSize: signal(25) },
  );
  table.view();
  return { data, table };
}

function summarize(samples: readonly number[]) {
  const sorted = [...samples].sort((a, b) => a - b);
  const medianIndex = Math.floor(sorted.length / 2);
  const p95Index = Math.ceil(sorted.length * 0.95) - 1;
  const medianMs = sorted[medianIndex];
  const p95Ms = sorted[p95Index];
  if (medianMs === undefined || p95Ms === undefined)
    throw new Error('A performance summary requires at least one sample.');
  const deviations = sorted.map((sample) => Math.abs(sample - medianMs)).sort((a, b) => a - b);
  return {
    samples: sorted.length,
    medianMs,
    p95Ms,
    madMs: deviations[Math.floor(deviations.length / 2)],
  };
}

function measure(operation: string, size: number, run: (iteration: number) => number): void {
  const samples: number[] = [];
  for (let iteration = 0; iteration < 35; iteration++) {
    const start = performance.now();
    const resultCount = run(iteration);
    samples.push(performance.now() - start);
    expect(resultCount).toBeGreaterThan(0);
  }
  process.stdout.write(
    `${JSON.stringify({
      kind: 'table-headless-benchmark',
      operation,
      size,
      runtime: {
        node: process.version,
        platform: process.platform,
        architecture: process.arch,
      },
      ...summarize(samples),
      samplesMs: samples,
    })}\n`,
  );
}

it.each([1_000, 10_000])('isolates Table data processing and query stages at %i rows', (size) => {
  const dataA = rows(size, 'a');
  const dataB = rows(size, 'b');
  const validation = fixture(dataA);
  measure('identity-validation', size, (iteration) => {
    const candidate = iteration % 2 ? dataA : dataB;
    validation.data.set(candidate);
    return validation.table.snapshot().rows.length;
  });

  const sorting = fixture(dataA);
  measure('sorting-plus-page-slice', size, (iteration) => {
    sorting.table.setQuery({
      sorting: [{ columnId: 'score', direction: iteration % 2 ? 'asc' : 'desc' }],
    });
    return sorting.table.view().rows.length;
  });

  const filtering = fixture(dataA);
  measure('filtering-plus-page-slice', size, (iteration) => {
    filtering.table.setQuery({
      filters: {
        columnId: 'department',
        operator: 'eq',
        value: iteration % 2 ? 'Finance' : 'Research',
      },
    });
    return filtering.table.view().rows.length;
  });

  const searching = fixture(dataA);
  measure('search-plus-page-slice', size, (iteration) => {
    searching.table.setQuery({ search: iteration % 2 ? 'record 1' : 'record 9' });
    return searching.table.view().rows.length;
  });

  const paging = fixture(dataA);
  measure('pagination-only-slice', size, (iteration) => {
    paging.table.setQuery({ pagination: { pageIndex: (iteration % 20) + 1, pageSize: 25 } });
    return paging.table.view().rows.length;
  });
});
