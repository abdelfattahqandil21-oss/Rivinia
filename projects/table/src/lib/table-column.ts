import type { TableBehavior } from './table-query';
import { prepareTableEdit, type PrepareTableEdit, type TableEditOptions } from './table-edit';

export type TableId = string | number;
type IdKey<TRow> = { [K in keyof TRow]-?: TRow[K] extends TableId ? K : never }[keyof TRow];
export type TableRowKey<TRow> = IdKey<TRow> | ((row: TRow) => TableId);

export type TableCellAlignment = 'start' | 'center' | 'end';
export type TableHeader = string | (() => string);

interface ColumnOptions<TRow> {
  readonly header: TableHeader;
  readonly formatter?: (value: unknown, row: TRow) => string;
  readonly canEdit?: (row: TRow) => boolean;
  readonly headerClass?: string | (() => string);
  readonly cellClass?: string | ((row: TRow) => string);
  readonly rowHeader?: boolean;
  readonly hidden?: boolean;
  readonly searchable?: boolean;
  readonly sortable?: TableBehavior<TRow>;
  readonly filterable?: TableBehavior<TRow>;
  readonly width?: string;
  readonly minWidth?: string;
  readonly maxWidth?: string;
  readonly align?: TableCellAlignment;
  readonly headerAlign?: TableCellAlignment;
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
  readonly label: TableHeader;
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
type TypedColumnOptions<TRow, TValue> = Omit<ColumnOptions<TRow>, 'formatter'> & {
  readonly formatter?: (value: TValue, row: TRow) => string;
};

export function tableColumn<TRow>() {
  return {
    accessor<TKey extends Extract<keyof TRow, string>>(
      key: TKey,
      options: TypedColumnOptions<TRow, TRow[TKey]> & { readonly id?: string } & TableEditOptions<
          TRow,
          TRow[TKey]
        >,
    ): TableColumn<TRow, TRow[TKey]> {
      const accessor = (row: TRow) => row[key];
      const prepareEdit = prepareTableEdit(accessor, options);
      const { formatter, ...rest } = options;
      return {
        ...rest,
        ...(formatter && {
          formatter: (value: unknown, row: TRow) => formatter(value as TRow[TKey], row),
        }),
        id: options.id ?? key,
        accessor,
        ...(prepareEdit && { prepareEdit, rowEditable: options.editable === true }),
      };
    },
    computed<TValue>(
      id: string,
      options: TypedColumnOptions<TRow, NoInfer<TValue>> & {
        readonly accessor: (row: TRow) => TValue;
      } & TableEditOptions<TRow, NoInfer<TValue>>,
    ): TableColumn<TRow, TValue> {
      const prepareEdit = prepareTableEdit(options.accessor, options);
      const { formatter, ...rest } = options;
      return {
        ...rest,
        ...(formatter && {
          formatter: (value: unknown, row: TRow) => formatter(value as TValue, row),
        }),
        id,
        ...(prepareEdit && { prepareEdit, rowEditable: options.editable === true }),
      };
    },
  };
}

/** Resolve presentation text without rebuilding the column or its query identity. */
export function resolveTableHeader(header: TableHeader): string {
  return typeof header === 'function' ? header() : header;
}
