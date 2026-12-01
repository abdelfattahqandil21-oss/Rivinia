import type { TableCellCoordinates } from './table-column';

export interface TableCellEdit<TRow, TValue = unknown> extends TableCellCoordinates<TRow> {
  readonly oldValue: TValue;
  readonly newValue: TValue;
}

type Parser<TValue> = (draft: string, previous: TValue) => TValue | undefined;

export type TableEditOptions<TRow, TValue> =
  | { readonly editable?: boolean; readonly parseEdit?: Parser<TValue> }
  | {
      readonly editable: (context: TableCellEdit<TRow, TValue>) => void;
      readonly parseEdit: Parser<TValue>;
    };

function defaultParse(draft: string, previous: unknown): unknown {
  if (typeof previous === 'string' || previous == null) return draft;
  if (typeof previous === 'number' && draft.trim()) {
    const value = Number(draft);
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof previous === 'boolean') {
    if (draft === 'true' || draft === 'false') return draft === 'true';
  }
  if (previous instanceof Date && /^\d{4}-\d{2}-\d{2}$/.test(draft)) {
    const date = new Date(draft);
    if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(draft)) return date;
  }
  return undefined;
}

export type PrepareTableEdit<TRow> = (
  coordinates: TableCellCoordinates<TRow>,
  draft: string,
) => (() => TableCellEdit<TRow> | undefined) | undefined;

export function prepareTableEdit<TRow, TValue>(
  accessor: (row: TRow) => TValue,
  options: TableEditOptions<TRow, TValue>,
): PrepareTableEdit<TRow> | undefined {
  const { editable, parseEdit } = options;
  if (!editable) return undefined;
  return (coordinates, draft) => {
    const oldValue = accessor(coordinates.row);
    if (typeof editable === 'function') {
      const newValue = parseEdit(draft, oldValue);
      if (newValue === undefined) return undefined;
      return () => {
        editable({ ...coordinates, oldValue, newValue });
        return undefined;
      };
    }
    const newValue = parseEdit ? parseEdit(draft, oldValue) : defaultParse(draft, oldValue);
    return newValue === undefined ? undefined : () => ({ ...coordinates, oldValue, newValue });
  };
}
