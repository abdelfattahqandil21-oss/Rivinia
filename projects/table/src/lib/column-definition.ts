import { tableColumn, type TableColumn, type TableHeader } from './table-column';
import type { TableBehavior } from './table-query';

export type TableField<TRow> = Extract<keyof TRow, string>;

/** Shared options for explicit field and computed column declarations. */
export interface TableColumnDefaults<TRow> {
  readonly sortable?: TableBehavior<TRow>;
  readonly filterable?: TableBehavior<TRow>;
  readonly searchable?: boolean;
  readonly editable?: boolean;
  readonly align?: 'start' | 'center' | 'end';
  readonly headerAlign?: 'start' | 'center' | 'end';
  readonly width?: string;
  readonly minWidth?: string;
  readonly maxWidth?: string;
}

type ColumnConfig<TRow> = Omit<
  TableColumn<TRow>,
  'id' | 'header' | 'accessor' | 'prepareEdit' | 'rowEditable'
> & { readonly header?: TableHeader; readonly editable?: boolean };

/** Plain configs keep raw values unknown; use a typed descriptor for value-aware callbacks. */
type FieldConfig<TRow, TKey extends TableField<TRow>> = ColumnConfig<TRow> & {
  readonly field: TKey;
  readonly id?: string;
  readonly valueGetter?: never;
  readonly accessor?: never;
};

export type TableFieldColumn<TRow> = {
  [TKey in TableField<TRow>]: FieldConfig<TRow, TKey>;
}[TableField<TRow>];

export type TableComputedColumn<TRow> = ColumnConfig<TRow> & {
  readonly id: string;
  readonly field?: never;
  readonly accessor?: never;
  readonly valueGetter: (row: TRow) => unknown;
};

/** Explicit schema only. A row's runtime properties never determine the columns. */
export type TableColumnDefinition<TRow> =
  TableField<TRow> | TableFieldColumn<TRow> | TableComputedColumn<TRow> | TableColumn<TRow>;

/** Contextual row typing for plain configurations; the typed factory remains available. */
export function defineColumns<TRow>(
  definitions: readonly TableColumnDefinition<TRow>[],
): readonly TableColumnDefinition<TRow>[] {
  return definitions;
}

export function resolveTableFieldHeader(field: string): string {
  const text = field
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Narrow built descriptors by value, not property presence: declarative configs
 * intentionally expose `accessor?: never`, which defeats an `in` check when optional
 * properties are considered by TypeScript with exactOptionalPropertyTypes.
 */
function isBuiltTableColumn<TRow>(
  definition: TableColumnDefinition<TRow>,
): definition is TableColumn<TRow> {
  return typeof definition !== 'string' && typeof definition.accessor === 'function';
}

/** O(C). Already-built descriptors keep identity and remain authoritative. */
export function resolveTableColumns<TRow>(
  definitions: readonly TableColumnDefinition<TRow>[],
  defaults: TableColumnDefaults<TRow> = {},
): readonly TableColumn<TRow>[] {
  const factory = tableColumn<TRow>();
  return definitions.map((definition): TableColumn<TRow> => {
    if (isBuiltTableColumn(definition)) return definition;
    // The heterogeneous field union is erased here, after the caller's field-specific
    // callbacks have been type-checked. The factory reads that same field at runtime.
    const config = typeof definition === 'string' ? { field: definition } : definition;
    const options = {
      header: config.header ?? resolveTableFieldHeader(config.field ?? config.id ?? ''),
      sortable: config.sortable ?? defaults.sortable ?? false,
      filterable: config.filterable ?? defaults.filterable ?? false,
      searchable: config.searchable ?? defaults.searchable ?? true,
      editable: config.editable ?? defaults.editable ?? false,
    };
    if (config.field !== undefined) {
      if (!config.field.trim()) throw new Error('Table field must be nonblank.');
      return factory.accessor(config.field, { ...defaults, ...config, ...options });
    }
    if (typeof config.valueGetter !== 'function') {
      throw new Error('Computed table columns require a valueGetter.');
    }
    return factory.computed(config.id, {
      ...defaults,
      ...config,
      ...options,
      accessor: config.valueGetter,
    });
  });
}
