import type { TableId, TableRowKey } from '@rivinia/table';

export function isNonblank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function resolveTableRowId<TRow>(row: TRow, rowKey: TableRowKey<TRow>): TableId | undefined {
  const id = typeof rowKey === 'function' ? rowKey(row) : row?.[rowKey];
  return isNonblank(id) || (typeof id === 'number' && Number.isFinite(id)) ? id : undefined;
}
