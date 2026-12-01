import type { TableId } from '@rivinia/table';
import { tableHeaderId } from './table-layout';

export interface TableRowGroup {
  readonly id: TableId;
  readonly label: string;
}

export interface TableGroupEntry<TRow> {
  readonly id: TableId;
  readonly row: TRow;
}

export interface TableBodyGroup<TRow> {
  readonly id: TableId;
  readonly label?: string;
  readonly headerId?: string;
  readonly rows: readonly TableGroupEntry<TRow>[];
  readonly offset: number;
}

export function groupTableRows<TRow>(
  rows: readonly TableGroupEntry<TRow>[],
  groupBy: ((row: TRow) => TableRowGroup) | undefined,
  tableId: string | undefined,
) {
  if (!groupBy) {
    const groups: readonly TableBodyGroup<TRow>[] = [{ id: '', rows, offset: 0 }];
    return { groups, rows, boundaries: undefined };
  }
  if (!tableId?.trim()) throw new Error('Grouped table rows require an explicit tableId.');
  const grouped = new Map<
    TableId,
    { readonly label: string; readonly rows: TableGroupEntry<TRow>[] }
  >();
  for (const entry of rows) {
    const { id, label } = groupBy(entry.row);
    if (!(typeof id === 'string' ? id.trim() : Number.isFinite(id))) {
      throw new Error('Table row groups require nonblank string or finite number IDs.');
    }
    const existing = grouped.get(id);
    if (existing && existing.label !== label) {
      throw new Error('A table row group ID cannot have multiple labels.');
    }
    if (existing) existing.rows.push(entry);
    else grouped.set(id, { label, rows: [entry] });
  }
  const result: TableGroupEntry<TRow>[] = [];
  const groups: TableBodyGroup<TRow>[] = [];
  const boundaries: { readonly end: number; readonly headerId: string }[] = [];
  for (const [id, group] of grouped) {
    const offset = result.length;
    const headerId = tableHeaderId(tableId, 'row-group', id);
    groups.push({ id, label: group.label, headerId, rows: group.rows, offset });
    const boundary = { end: offset + group.rows.length, headerId };
    for (const entry of group.rows) {
      boundaries.push(boundary);
      result.push(entry);
    }
  }
  if (!groups.length) groups.push({ id: '', rows, offset: 0 });
  return { groups, rows: result, boundaries };
}
