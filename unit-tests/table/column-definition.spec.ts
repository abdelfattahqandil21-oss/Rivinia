import '@angular/compiler';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import {
  defineColumns,
  resolveTableColumns,
  resolveTableHeader,
  tableColumn,
} from '@rivinia/table';
import { createTable, exportTableCsv } from '@rivinia/table/headless';

interface Row {
  id: number;
  stationName: string;
  salary: number;
  privateCode: string;
}
const records: readonly Row[] = [
  { id: 1, stationName: 'Cairo', salary: 2000, privateCode: 'private' },
  { id: 2, stationName: 'Giza', salary: 100, privateCode: 'private' },
];
const rows = signal<readonly Row[]>(records);
const rowKey = signal<'id'>('id');

describe('explicit column definitions', () => {
  it('resolves selected keys only and applies defaults without losing false', () => {
    const columns = resolveTableColumns<Row>(
      ['stationName', { field: 'salary', sortable: false }],
      { sortable: true },
    );
    expect(columns.map(({ id }) => id)).toEqual(['stationName', 'salary']);
    expect(columns.map(({ sortable }) => sortable)).toEqual([true, false]);
    expect(columns[0]?.header).toBe('Station Name');
    expect(
      columns[0]?.accessor({ id: 1, stationName: 'Cairo', salary: 2000, privateCode: 'private' }),
    ).toBe('Cairo');
  });
  it('applies global and per-column cell and header alignment defaults', () => {
    const columns = resolveTableColumns<Row>(
      ['stationName', { field: 'salary', align: 'end', headerAlign: 'center' }],
      { align: 'center', headerAlign: 'start' },
    );
    expect(columns.map(({ align, headerAlign }) => [align, headerAlign])).toEqual([
      ['center', 'start'],
      ['end', 'center'],
    ]);
  });

  it('keeps typed descriptors and supports computed values and explicit identity', () => {
    const typed = tableColumn<Row>().accessor('salary', {
      header: 'Salary',
      formatter: (value) => value.toFixed(2),
    });
    const columns = resolveTableColumns<Row>([
      typed,
      { id: 'double', valueGetter: (row) => row.salary * 2 },
    ]);
    expect(columns[0]).toBe(typed);
    expect(
      columns[1]?.accessor({ id: 1, stationName: 'Cairo', salary: 2000, privateCode: 'private' }),
    ).toBe(4000);
    expect(
      typed.formatter?.(20, { id: 1, stationName: 'Cairo', salary: 2000, privateCode: 'private' }),
    ).toBe('20.00');
  });
  it('does not invalidate raw sorting when only a reactive header changes', () => {
    const lang = signal('en');
    const read = vi.fn((row: Row) => row.salary);
    const columns = signal(
      defineColumns<Row>([
        {
          id: 'salary',
          valueGetter: read,
          header: () => (lang() === 'en' ? 'Salary' : 'المرتب'),
          sortable: true,
        },
      ]),
    );
    const table = createTable({ rows, columns, rowKey });
    expect(table.setQuery({ sorting: [{ columnId: 'salary', direction: 'asc' }] })).toBe(true);
    expect(table.view().rows.map((row) => row.id)).toEqual([2, 1]);
    const before = table.view().columns[0];
    const calls = read.mock.calls.length;
    lang.set('ar');
    expect(table.view().columns[0]).toBe(before);
    expect(before && resolveTableHeader(before.header)).toBe('المرتب');
    expect(read).toHaveBeenCalledTimes(calls);
    table.dispose();
  });
  it('preserves field-specific formatter and parser types', () => {
    const salary = tableColumn<Row>().accessor('salary', {
      header: 'Salary',
      editable: true,
      formatter: (value) => value.toFixed(2),
      parseEdit: (draft, previous) =>
        Number.isFinite(Number(draft)) ? previous + Number(draft) : undefined,
    });
    const columns = resolveTableColumns(defineColumns<Row>([salary]));
    const column = columns[0];
    const row = { id: 1, stationName: 'Cairo', salary: 2000, privateCode: 'private' };
    expect(column?.formatter?.(column.accessor(row), row)).toBe('2000.00');
    const commit = column?.prepareEdit?.(
      { row, rowId: 1, columnId: 'salary', rowIndex: 0, columnIndex: 0, absoluteRowIndex: 0 },
      '25',
    );
    expect(commit?.()?.newValue).toBe(2025);
  });
  it('retires sort and filter references when a schema removes a column', () => {
    const columns = signal(
      defineColumns<Row>(['stationName', { field: 'salary', sortable: true, filterable: true }]),
    );
    const table = createTable({ rows, columns, rowKey });
    expect(
      table.setQuery({
        sorting: [{ columnId: 'salary', direction: 'desc' }],
        filters: { columnId: 'salary', operator: 'gt', value: 100 },
      }),
    ).toBe(true);
    columns.set(defineColumns<Row>(['stationName']));
    expect(table.query().sorting).toEqual([]);
    expect(table.query().filters).toBeNull();
    expect(table.view().rows).toHaveLength(2);
    columns.set(defineColumns<Row>(['stationName', { field: 'salary', sortable: true }]));
    expect(table.query().sorting).toEqual([]);
    table.dispose();
  });
  it('exports raw numeric values rather than formatted text', () => {
    const columns = resolveTableColumns<Row>([
      {
        field: 'salary',
        header: () => 'Pay',
        formatter: (value) => `${String(value)} EGP`,
      },
    ]);
    expect(exportTableCsv(records, columns)).toBe('Pay\r\n2000\r\n100');
  });
});
