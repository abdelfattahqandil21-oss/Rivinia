import '@angular/compiler';
import { signal } from '@angular/core';
import { tableColumn, type TableId, type TableRowKey } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';
import { describe, expect, it, vi } from 'vitest';

interface Row {
  readonly id: TableId;
  readonly label: string;
  readonly active: boolean;
  readonly nested: { count: number };
}

const columns = tableColumn<Row>();
const label = columns.accessor('label', { header: 'Label' });
const active = columns.accessor('active', { header: 'Active' });
const nested = columns.accessor('nested', { header: 'Nested' });
const count = columns.computed('count', { header: 'Count', accessor: (row) => row.nested.count });
const row: Row = { id: 0, label: 'first', active: true, nested: { count: 8 } };

function fixture(initial: readonly Row[] = [row]) {
  const rows = signal(initial);
  const definitions = signal([label, active, nested, count]);
  const rowKey = signal<TableRowKey<Row>>('id');
  const table = createTable({ rows, columns: definitions, rowKey });
  return { rows, definitions, rowKey, table };
}

describe('table foundation', () => {
  it('reads mixed property and computed values without changing the source', () => {
    const { table } = fixture();
    const snapshot = table.snapshot();
    expect(snapshot.rows).toEqual([{ id: 0, row }]);
    expect(snapshot.rows[0]?.row).toBe(row);
    expect(snapshot.columns.map((column) => column.accessor(row))).toEqual([
      'first',
      true,
      { count: 8 },
      8,
    ]);
    expect(snapshot.columns.map((column) => column.id)).toEqual([
      'label',
      'active',
      'nested',
      'count',
    ]);
  });

  it('keeps numeric, string and whitespace-preserving identities distinct', () => {
    const { table, rowKey } = fixture([row, { ...row, id: '0' }, { ...row, id: ' 0 ' }]);
    const accessor = vi.fn((record: Row) => record.id);
    rowKey.set(accessor);
    expect(table.snapshot().rows.map((entry) => entry.id)).toEqual([0, '0', ' 0 ']);
    expect(accessor).toHaveBeenCalledTimes(3);
    table.snapshot();
    expect(accessor).toHaveBeenCalledTimes(3);
  });

  it.each(['', ' \t', NaN, Infinity, -Infinity])('rejects initial row ID %s', (id) => {
    const { table } = fixture([{ ...row, id }]);
    expect(() => table.snapshot()).toThrow('row at index 0');
    expect(table.error()).toBeInstanceOf(Error);
  });

  it('rejects an absent ID from an untyped row at runtime', () => {
    const malformed = { ...row };
    Reflect.deleteProperty(malformed, 'id');
    const { table } = fixture([malformed]);
    expect(() => table.snapshot()).toThrow('row at index 0');
  });

  it('rejects a missing key even with empty data', () => {
    const { rows, definitions } = fixture([]);
    const source = { rows, columns: definitions, rowKey: signal<TableRowKey<Row>>('id') };
    Reflect.deleteProperty(source, 'rowKey');
    const table = createTable(source);
    expect(() => table.snapshot()).toThrow('requires a rowKey');
  });

  it('rejects a duplicate initial row ID explicitly', () => {
    const { table } = fixture([row, { ...row }]);
    expect(() => table.snapshot()).toThrow('Duplicate table row ID 0');
  });

  it.each(['', '  '])('rejects invalid column ID "%s"', (id) => {
    const { definitions, table } = fixture();
    definitions.set([{ ...label, id }]);
    expect(() => table.snapshot()).toThrow('column at index 0');
  });

  it('rejects duplicate columns and retains rows and columns atomically', () => {
    const { definitions, rows, table } = fixture();
    const snapshot = table.snapshot();
    rows.set([{ ...row, id: 2 }]);
    definitions.set([label, { ...label }]);
    expect(table.snapshot()).toBe(snapshot);
    expect(table.error()?.message).toContain('Duplicate table column ID');
    definitions.set([active]);
    expect(table.snapshot()).toEqual({
      rows: [{ id: 2, row: { ...row, id: 2 } }],
      columns: [active],
    });
    expect(table.error()).toBeUndefined();
  });

  it('retains the last valid snapshot through successive row failures', () => {
    const { rows, rowKey, definitions, table } = fixture();
    const snapshot = table.snapshot();
    rows.set([row, row]);
    definitions.set([active]);
    expect(table.error()?.message).toContain('Duplicate table row ID');
    expect(table.snapshot()).toBe(snapshot);

    rowKey.set(() => {
      throw new Error('consumer failure');
    });
    expect(table.error()?.message).toContain('rowKey failed at row index 0');
    expect(table.snapshot()).toBe(snapshot);

    rows.set([{ ...row, id: 2 }, row]);
    rowKey.set('id');
    expect(table.snapshot().rows.map((entry) => entry.id)).toEqual([2, 0]);
    expect(table.snapshot().columns).toEqual([active]);
  });

  it('recovers after an invalid initial candidate and keeps instances independent', () => {
    const first = fixture([row, row]);
    const second = fixture();
    expect(() => first.table.snapshot()).toThrow('Duplicate');
    expect(second.table.snapshot().rows).toEqual([{ id: 0, row }]);
    first.rows.set([]);
    expect(first.table.snapshot().rows).toEqual([]);
    expect(first.table.error()).toBeUndefined();
    expect(second.table.snapshot().rows).toHaveLength(1);
  });
});

it('reuses identified rows when only the columns change', () => {
  const { table, rowKey, rows, definitions } = fixture();
  const readKey = vi.fn((record: Row) => record.id);
  rowKey.set(readKey);
  const entries = table.snapshot().rows;
  definitions.set([active, label]);
  expect(table.snapshot().rows).toBe(entries);
  expect(readKey).toHaveBeenCalledTimes(1);
  rows.set([{ ...row, id: 9 }]);
  expect(table.snapshot().rows.map((entry) => entry.id)).toEqual([9]);
  expect(readKey).toHaveBeenCalledTimes(2);
});
