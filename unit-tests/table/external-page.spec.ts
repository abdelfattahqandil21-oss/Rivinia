import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { tableColumn, type TableExternalPage } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';

interface RecordRow {
  id: number;
  name: string;
}
const columns = [tableColumn<RecordRow>().accessor('name', { header: 'Name', sortable: true })];

function fixture() {
  const rows = signal<readonly RecordRow[]>([
    { id: 3, name: 'Z' },
    { id: 4, name: 'A' },
  ]);
  const externalPage = signal<TableExternalPage>({ pageIndex: 1, pageSize: 2, total: 6 });
  const table = createTable(
    { rows, columns: signal(columns), rowKey: signal<'id'>('id') },
    { externalPage },
  );
  return { rows, externalPage, table };
}

describe('consumer-owned external pages', () => {
  it('does not slice or sort an accepted page again', () => {
    const { table, externalPage, rows } = fixture();
    externalPage.set({
      pageIndex: 1,
      pageSize: 2,
      total: 6,
      sorting: [{ columnId: 'name', direction: 'asc' }],
    });
    expect(table.view().rows.map(({ row }) => row.name)).toEqual(['Z', 'A']);
    expect(table.view()).toMatchObject({ pageIndex: 1, start: 2, total: 6 });
    expect(table.query().sorting).toEqual([{ columnId: 'name', direction: 'asc' }]);
    expect(table.setQuery({ pagination: { pageIndex: 2, pageSize: 2 } })).toBe(false);
    expect(table.refresh()).toBe(false);
    rows.set([{ id: 5, name: 'C' }]);
    externalPage.set({ pageIndex: 2, pageSize: 2, total: 5 });
    expect(table.view()).toMatchObject({ pageIndex: 2, start: 4, total: 5 });
    expect(table.view().rows.map(({ id }) => id)).toEqual([5]);
    table.dispose();
  });

  it('rejects inconsistent metadata and managed/external combinations', () => {
    const { table, externalPage, rows } = fixture();
    externalPage.set({ pageIndex: 3, pageSize: 2, total: 6 });
    expect(() => table.view()).toThrow('Invalid external Table page metadata');
    externalPage.set({ pageIndex: 0, pageSize: 1, total: 6 });
    expect(() => table.view()).toThrow('External Table rows do not match page metadata');
    const load = vi.fn();
    const conflicting = createTable(
      { rows, columns: signal(columns), rowKey: signal<'id'>('id') },
      { externalPage, load: signal(load) },
    );
    expect(() => conflicting.view()).toThrow('externalPage cannot be combined with load');
    expect(load).not.toHaveBeenCalled();
    conflicting.dispose();
    table.dispose();
  });
});
