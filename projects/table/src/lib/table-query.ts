export type TableSort = { readonly columnId: string; readonly direction: 'asc' | 'desc' };

/** Zero-based page index and positive page size. */
export interface TablePagination {
  readonly pageIndex: number;
  readonly pageSize: number;
}

/** Metadata for a page already obtained by the consumer. Publish with its rows atomically. */
export interface TableExternalPage extends TablePagination {
  readonly total: number;
  /** Current accepted server sort; omit for an unsorted result. */
  readonly sorting?: readonly TableSort[];
}

export type TableFilterValue = string | number | boolean | Date | null;

export type TableFilter =
  | { readonly operator: 'and' | 'or'; readonly children: readonly TableFilter[] }
  | { readonly columnId: string; readonly operator: 'eq' | 'ne'; readonly value: TableFilterValue }
  | {
      readonly columnId: string;
      readonly operator: 'lt' | 'lte' | 'gt' | 'gte';
      readonly value: string | number | Date;
    }
  | {
      readonly columnId: string;
      readonly operator: 'contains' | 'startsWith' | 'endsWith';
      readonly value: string;
    }
  | { readonly columnId: string; readonly operator: 'isNull' };

export interface TableQuery {
  readonly pagination: TablePagination | null;
  readonly sorting: readonly TableSort[];
  readonly filters: TableFilter | null;
  readonly search: string;
}

export type TableResult<TRow> =
  | { readonly kind: 'rows'; readonly rows: readonly TRow[] }
  | {
      readonly kind: 'page';
      readonly rows: readonly TRow[];
      readonly total?: number;
      readonly hasNext?: boolean;
      readonly revision?: string | number;
    };

/** Advanced managed-load context. Not required for consumer-owned requests. */
export interface TableQueryContext<TRow> {
  readonly query: TableQuery;
  readonly signal: AbortSignal;
  readonly current: boolean;
  /** Accept a result only while this request owns the current query. */
  commit(result: TableResult<TRow>): boolean;
  /** Report an error only while this request owns the current query. */
  fail(error: unknown): boolean;
  /** Register teardown for work owned by this managed request. */
  onCleanup(cleanup: () => void): void;
}

export type TableQueryHandler<TRow> = (context: TableQueryContext<TRow>) => void;
export type TableBehavior<TRow> = boolean | TableQueryHandler<TRow>;
