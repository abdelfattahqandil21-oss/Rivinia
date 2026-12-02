import { resolveTableHeader } from '@rivinia/table';
import type { TableCellCoordinates, TableColumn, TableId } from '@rivinia/table';

export interface Span {
  readonly row: number;
  readonly column: number;
  readonly rows: number;
  readonly columns: number;
}

export function resolveSpans<TRow>(
  rows: readonly { readonly id: TableId; readonly row: TRow }[],
  columns: readonly TableColumn<TRow>[],
  start: number,
  hasDetails: boolean,
  boundaries?: readonly { readonly end: number }[],
  absolutePositions?: ReadonlyMap<TableId, number>,
) {
  const spans = new Map<number, Map<number, Span>>();
  const visible = new Map<number, readonly TableColumn<TRow>[]>();
  const indices = new Map<string, number>();
  const configured = columns.flatMap(({ rowSpan, colSpan, id }, columnIndex) =>
    rowSpan === undefined && colSpan === undefined ? [] : [{ rowSpan, colSpan, id, columnIndex }],
  );
  if (!configured.length) {
    return { spans, visible, indices, error: undefined };
  }
  function rejected(message: string) {
    spans.clear();
    return { spans, visible, indices, error: message };
  }
  for (const [rowIndex, entry] of rows.entries()) {
    for (const { rowSpan, colSpan, id, columnIndex } of configured) {
      let height = typeof rowSpan === 'number' ? rowSpan : 1;
      let width = typeof colSpan === 'number' ? colSpan : 1;
      if (typeof rowSpan === 'function' || typeof colSpan === 'function') {
        const context: TableCellCoordinates<TRow> = {
          row: entry.row,
          rowId: entry.id,
          columnId: id,
          rowIndex,
          columnIndex,
          absoluteRowIndex: absolutePositions?.get(entry.id) ?? start + rowIndex,
        };
        if (typeof rowSpan === 'function') height = rowSpan(context);
        if (typeof colSpan === 'function') width = colSpan(context);
      }
      if (
        !Number.isSafeInteger(height) ||
        height < 1 ||
        height > 65_534 ||
        !Number.isSafeInteger(width) ||
        width < 1 ||
        width > 1_000 ||
        rowIndex + height > rows.length ||
        columnIndex + width > columns.length ||
        (hasDetails && height > 1) ||
        rowIndex + height > (boundaries?.[rowIndex]?.end ?? rows.length)
      ) {
        return rejected(
          `Invalid table span at row ${String(rowIndex)}, column ${String(columnIndex)}.`,
        );
      }
      if (height === 1 && width === 1) continue;
      if (spans.get(rowIndex)?.has(columnIndex)) {
        return rejected(
          `Overlapping table span at row ${String(rowIndex)}, column ${String(columnIndex)}.`,
        );
      }
      const span = { row: rowIndex, column: columnIndex, rows: height, columns: width };
      for (let r = rowIndex; r < rowIndex + height; r++) {
        let entries = spans.get(r);
        if (!entries) {
          entries = new Map();
          spans.set(r, entries);
        }
        for (let c = columnIndex; c < columnIndex + width; c++) {
          if (entries.has(c)) {
            return rejected(`Overlapping table span at row ${String(r)}, column ${String(c)}.`);
          }
          entries.set(c, span);
        }
      }
    }
  }
  for (const [columnIndex, column] of columns.entries()) indices.set(column.id, columnIndex);
  for (const [rowIndex, entries] of spans) {
    visible.set(
      rowIndex,
      columns.filter((_column, col) => {
        const span = entries.get(col);
        return !span || (span.row === rowIndex && span.column === col);
      }),
    );
  }
  return { spans, visible, indices, error: undefined };
}

export interface Header {
  readonly id: string | null;
  readonly label: string;
  readonly start: number;
  readonly width: number;
  readonly height: number;
  readonly scope: 'col' | 'colgroup' | null;
  readonly columnId: string | undefined;
}

function idPart(value: TableId): string {
  return encodeURIComponent(JSON.stringify(value));
}

export function tableHeaderId(tableId: string, kind: string, ...parts: TableId[]): string {
  return [idPart(tableId), kind, ...parts.map(idPart)].join(':');
}

export function resolveHeaders<TRow>(columns: readonly TableColumn<TRow>[], tableId?: string) {
  const depth = columns.reduce(
    (maximum, column) => Math.max(maximum, column.headerPath?.length ?? 0),
    0,
  );
  if (depth && !tableId?.trim())
    throw new Error('Grouped table headers require an explicit tableId.');
  const levels: Header[][] = [];
  const associations = new Map<string, string[]>();
  for (let level = 0; level <= depth; level++) {
    const headers: Header[] = [];
    levels.push(headers);
    let previousGroup: Header | undefined;
    let previousPath: string | undefined;
    for (const [index, column] of columns.entries()) {
      const path = column.headerPath ?? [];
      if (path.length < level) continue;
      const group = path[level];
      if (!group) {
        const id = tableId ? tableHeaderId(tableId, 'col', column.id) : null;
        headers.push({
          id,
          label: resolveTableHeader(column.header),
          start: index,
          width: 1,
          height: depth - level + 1,
          scope: 'col',
          columnId: column.id,
        });
        if (id) associations.set(column.id, [...(associations.get(column.id) ?? []), id]);
        previousGroup = undefined;
        continue;
      }
      const pathKey = JSON.stringify(
        path.slice(0, level + 1).map((item) => [item.id, resolveTableHeader(item.label)]),
      );
      let header: Header;
      if (
        previousGroup &&
        pathKey === previousPath &&
        previousGroup.start + previousGroup.width === index
      ) {
        header = { ...previousGroup, width: previousGroup.width + 1 };
        headers[headers.length - 1] = header;
      } else {
        header = {
          id: tableId ? tableHeaderId(tableId, 'group', level, index, group.id) : null,
          label: resolveTableHeader(group.label),
          start: index,
          width: 1,
          height: 1,
          scope: level === 0 ? 'colgroup' : null,
          columnId: undefined,
        };
        headers.push(header);
      }
      const id = header.id;
      if (id) associations.set(column.id, [...(associations.get(column.id) ?? []), id]);
      previousGroup = header;
      previousPath = pathKey;
    }
  }
  return { levels, associations, depth };
}
