import type { TableBehavior } from './table-query';
import { prepareTableEdit, type PrepareTableEdit, type TableEditOptions } from './table-edit';

export type TableId = string | number;
type IdKey<TRow> = { [K in keyof TRow]-?: TRow[K] extends TableId ? K : never }[keyof TRow];
export type TableRowKey<TRow> = IdKey<TRow> | ((row: TRow) => TableId);
interface ColumnOptions<TRow> {
  readonly header: string;
  readonly rowHeader?: boolean;
  readonly hidden?: boolean;
  readonly searchable?: boolean;
  readonly sortable?: TableBehavior<TRow>;
  readonly filterable?: TableBehavior<TRow>;
  readonly width?: string;
  readonly minWidth?: string;
  readonly maxWidth?: string;
  readonly align?: 'start' | 'center' | 'end';
  readonly headerPath?: readonly TableHeaderGroup[];
  readonly rowSpan?: number | ((context: TableCellCoordinates<TRow>) => number);
  readonly colSpan?: number | ((context: TableCellCoordinates<TRow>) => number);
}
export interface TableColumn<TRow, TValue = unknown> extends ColumnOptions<TRow> {
  readonly id: string;
  readonly accessor: (row: TRow) => TValue;
  readonly prepareEdit?: PrepareTableEdit<TRow>;
  readonly rowEditable?: boolean;
}
export interface TableHeaderGroup {
  readonly id: string;
  readonly label: string;
}

export interface TableCellCoordinates<TRow> {
  readonly row: TRow;
  readonly rowId: TableId;
  readonly columnId: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly absoluteRowIndex: number | null;
}
export interface TableCellContext<TRow, TValue> extends Omit<
  TableCellCoordinates<TRow>,
  'row' | 'absoluteRowIndex'
> {
  readonly $implicit: TRow;
  readonly value: TValue;
  readonly absoluteRowIndex?: number | null;
}
export function tableColumn<TRow>() {
  return {
    accessor<TKey extends Extract<keyof TRow, string>>(
      key: TKey,
      options: ColumnOptions<TRow> & { readonly id?: string } & TableEditOptions<TRow, TRow[TKey]>,
    ): TableColumn<TRow, TRow[TKey]> {
      const accessor = (row: TRow) => row[key];
      const prepareEdit = prepareTableEdit(accessor, options);
      return {
        ...options,
        id: options.id ?? key,
        accessor,
        ...(prepareEdit && { prepareEdit, rowEditable: options.editable === true }),
      };
    },
    computed<TValue>(
      id: string,
      options: ColumnOptions<TRow> & {
        readonly accessor: (row: TRow) => TValue;
      } & TableEditOptions<TRow, NoInfer<TValue>>,
    ): TableColumn<TRow, TValue> {
      const prepareEdit = prepareTableEdit(options.accessor, options);
      return {
        ...options,
        id,
        ...(prepareEdit && { prepareEdit, rowEditable: options.editable === true }),
      };
    },
  };
}
