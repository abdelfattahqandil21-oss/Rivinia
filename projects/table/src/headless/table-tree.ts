import type { TableId, TableRowKey } from '@rivinia/table';
import { resolveTableRowId } from './table-identity';

export function flattenTableTree<TRow>(
  rows: readonly TRow[],
  rowKey: TableRowKey<NoInfer<TRow>>,
  childrenOf: (row: NoInfer<TRow>) => readonly TRow[],
  expanded: ReadonlySet<TableId>,
) {
  const flat: TRow[] = [];
  const details = new Map<TableId, { readonly depth: number; readonly expandable: boolean }>();
  const levels = [{ iterator: rows.values(), depth: 0 }];
  while (levels.length) {
    const level = levels.at(-1);
    if (!level) break;
    const result = level.iterator.next();
    if (result.done) {
      levels.pop();
      continue;
    }
    const row = result.value;
    const id = resolveTableRowId(row, rowKey);
    if (id === undefined || details.has(id))
      throw new Error('Invalid or duplicate visible tree row ID.');
    const children = childrenOf(row);
    flat.push(row);
    details.set(id, { depth: level.depth, expandable: children.length > 0 });
    if (expanded.has(id) && children.length) {
      levels.push({ iterator: children.values(), depth: level.depth + 1 });
    }
  }
  return { rows: flat, details };
}
