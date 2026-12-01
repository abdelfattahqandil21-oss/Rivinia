import type { TableColumn } from '@rivinia/table';

export interface TableColumnPresentation {
  readonly id: string;
  readonly hidden?: boolean;
  readonly width?: number;
  readonly pinned?: 'start' | 'end';
}

export function positionColumns<TRow>(
  columns: readonly TableColumn<TRow>[],
  state: readonly TableColumnPresentation[],
) {
  const definitions = new Map(columns.map((column) => [column.id, column]));
  const presentation = new Map<string, TableColumnPresentation>();
  const ordered: TableColumn<TRow>[] = [];
  for (const item of state) {
    const column = definitions.get(item.id);
    if (!column || presentation.has(item.id)) continue;
    if (item.width !== undefined && (!Number.isFinite(item.width) || item.width <= 0)) continue;
    definitions.delete(item.id);
    presentation.set(item.id, item);
    if (!item.hidden) ordered.push(column);
  }
  ordered.push(...definitions.values());
  const start: TableColumn<TRow>[] = [];
  const center: TableColumn<TRow>[] = [];
  const end: TableColumn<TRow>[] = [];
  for (const column of ordered) {
    const item = presentation.get(column.id);
    if (item?.pinned === 'start' && item.width !== undefined) start.push(column);
    else if (item?.pinned === 'end' && item.width !== undefined) end.push(column);
    else center.push(column);
  }
  const positions = new Map<string, { readonly start?: string; readonly end?: string }>();
  let before = 0;
  let after = 0;
  for (const column of start) {
    positions.set(column.id, { start: String(before) + 'px' });
    before += presentation.get(column.id)?.width ?? 0;
  }
  for (let index = end.length - 1; index >= 0; index--) {
    const column = end[index];
    if (!column) continue;
    positions.set(column.id, { end: String(after) + 'px' });
    after += presentation.get(column.id)?.width ?? 0;
  }
  return { columns: [...start, ...center, ...end], presentation, positions };
}
