import { computed, linkedSignal, signal, type Signal } from '@angular/core';
import { resolveTableColumns } from '@rivinia/table';
import type {
  TableBehavior,
  TableColumnDefinition,
  TableColumnDefaults,
  TableColumn,
  TableId,
  TableExternalPage,
  TableQuery,
  TableQueryHandler,
  TableResult,
  TableRowKey,
} from '@rivinia/table';
import { createLocalQuery, filterColumns, sliceResolvedRows } from './local-query';
import { filterKey } from './query-key';
import { createRemoteQuery } from './remote-query';
import type { TableCacheOptions } from './table-cache';
import { isNonblank, resolveTableRowId } from './table-identity';

/** Reactive, consumer-owned records, column definitions and stable row identity. */
export interface TableSource<TRow> {
  readonly rows: Signal<readonly TRow[]>;
  readonly columns: Signal<readonly TableColumnDefinition<NoInfer<TRow>>[]>;
  readonly rowKey: Signal<TableRowKey<NoInfer<TRow>>>;
}

export interface TableSnapshot<TRow> {
  readonly rows: readonly { readonly id: TableId; readonly row: TRow }[];
  readonly columns: readonly TableColumn<TRow>[];
}

type Validation<TRow> =
  | { readonly snapshot: TableSnapshot<TRow>; readonly error: Error | undefined }
  | { readonly snapshot: undefined; readonly error: Error };

function validateColumns<TRow>(columns: readonly TableColumn<TRow>[]): Error | undefined {
  const columnIds = new Set<string>();
  for (let index = 0; index < columns.length; index++) {
    const id = columns[index]?.id;
    if (!isNonblank(id)) {
      return new Error(`Table column at index ${String(index)} requires a nonblank string ID.`);
    }
    if (columnIds.has(id)) {
      return new Error(`Duplicate table column ID "${id}" at index ${String(index)}.`);
    }
    columnIds.add(id);
  }

  return undefined;
}

function identifyRows<TRow>(
  rows: readonly TRow[],
  rowKey: TableRowKey<TRow> | undefined,
): TableSnapshot<TRow>['rows'] | Error {
  if (
    typeof rowKey !== 'function' &&
    typeof rowKey !== 'string' &&
    typeof rowKey !== 'number' &&
    typeof rowKey !== 'symbol'
  ) {
    return new Error('Table requires a rowKey property or accessor.');
  }

  const rowIds = new Set<TableId>();
  const identified: TableSnapshot<TRow>['rows'][number][] = [];
  for (const [index, row] of rows.entries()) {
    let id: TableId | undefined;
    try {
      id = resolveTableRowId(row, rowKey);
    } catch (cause) {
      return new Error(`Table rowKey failed at row index ${String(index)}.`, { cause });
    }
    if (id === undefined) {
      return new Error(
        `Table row at index ${String(index)} requires a nonblank string or finite numeric ID.`,
      );
    }
    if (rowIds.has(id)) {
      return new Error(`Duplicate table row ID ${JSON.stringify(id)} at index ${String(index)}.`);
    }
    rowIds.add(id);
    identified.push({ id, row });
  }
  return identified;
}

function readRowKey<TRow>(rowKey?: Signal<TableRowKey<TRow>>) {
  return rowKey?.();
}

function validatePagination(page: TableQuery['pagination']): void {
  if (
    page &&
    (!Number.isSafeInteger(page.pageIndex) ||
      page.pageIndex < 0 ||
      !Number.isSafeInteger(page.pageSize) ||
      page.pageSize < 1 ||
      !Number.isSafeInteger(page.pageIndex * page.pageSize))
  ) {
    throw new Error('Table pagination requires a nonnegative page index and positive page size.');
  }
}

export interface TableQueryOptions<TRow> {
  /** A consumer-owned page bypasses local query stages and managed loading. */
  readonly externalPage?: Signal<TableExternalPage | undefined>;
  readonly columnDefaults?: Signal<TableColumnDefaults<TRow> | undefined>;
  readonly searchable?: Signal<TableBehavior<TRow>>;
  readonly pagination?: Signal<TableBehavior<TRow>>;
  readonly pageSize?: Signal<number>;
  readonly locale?: Signal<string>;
  readonly load?: Signal<TableQueryHandler<TRow> | undefined>;
  readonly initialPage?: Signal<TableResult<TRow> | undefined>;
  readonly cache?: Signal<boolean | TableCacheOptions>;
  readonly datasetKey?: Signal<TableId | undefined>;
}

/** Creates signal-derived table state without rendering or HTTP dependencies.
 * Call dispose when the owner is destroyed. Managed loading is optional.
 */
export function createTable<TRow>(
  source: TableSource<TRow>,
  options: TableQueryOptions<NoInfer<TRow>> = {},
) {
  const resolvedColumns = computed(() => {
    try {
      return resolveTableColumns<TRow>(source.columns(), options.columnDefaults?.());
    } catch (cause) {
      return cause instanceof Error
        ? cause
        : new Error('Invalid table column definition.', { cause });
    }
  });
  const rowKey = computed(() => readRowKey<TRow>(source.rowKey));
  const identified = computed(() => identifyRows(source.rows(), rowKey()));
  const validation = linkedSignal({
    source: () => {
      const key = rowKey();
      if (
        typeof key !== 'function' &&
        typeof key !== 'string' &&
        typeof key !== 'number' &&
        typeof key !== 'symbol'
      ) {
        return new Error('Table requires a rowKey property or accessor.');
      }
      const columns = resolvedColumns();
      if (columns instanceof Error) return columns;
      const invalidColumns = validateColumns(columns);
      if (invalidColumns) return invalidColumns;
      const rows = identified();
      return rows instanceof Error ? rows : { rows, columns };
    },
    computation: (
      candidate: TableSnapshot<TRow> | Error,
      previous: { value: Validation<TRow> } | undefined,
    ): Validation<TRow> => {
      if (!(candidate instanceof Error)) return { snapshot: candidate, error: undefined };
      const snapshot = previous?.value.snapshot;
      return snapshot === undefined
        ? { snapshot: undefined, error: candidate }
        : { snapshot, error: candidate };
    },
  });

  const snapshot = computed(() => {
    const result = validation();
    if (result.snapshot === undefined) throw result.error;
    return result.snapshot;
  });
  const error = computed(() => validation().error);
  const defaultQuery = computed<TableQuery>(() => {
    const pagination = options.pagination?.()
      ? { pageIndex: 0, pageSize: options.pageSize?.() ?? 20 }
      : null;
    validatePagination(pagination);
    return { search: '', sorting: [], filters: null, pagination };
  });
  const requested = linkedSignal<readonly TableColumn<TRow>[], TableQuery | undefined>({
    source: () => snapshot().columns,
    computation: (schema, previous) => {
      const query = previous?.value;
      if (!query) return undefined;
      const columns = new Map(schema.map((column) => [column.id, column]));
      const sorting = query.sorting.filter((sort) => columns.get(sort.columnId)?.sortable);
      const filters = filterColumns(query.filters).every((id) => columns.get(id)?.filterable)
        ? query.filters
        : null;
      if (sorting.length === query.sorting.length && filters === query.filters) return query;
      return {
        ...query,
        sorting,
        filters,
        pagination: query.pagination && { ...query.pagination, pageIndex: 0 },
      };
    },
  });
  const delegated = signal(false);
  const localQuery = computed(() => requested() ?? defaultQuery());
  const local = createLocalQuery(snapshot, localQuery, () => options.locale?.() ?? 'en');
  let disposed = false;
  let currentHandler: TableQueryHandler<TRow> | undefined;

  function prepare(result: TableResult<TRow>, query: TableQuery) {
    snapshot();
    const validated = identifyRows(result.rows, rowKey());
    if (validated instanceof Error) throw validated;
    if (result.kind === 'rows') {
      return {
        ...sliceResolvedRows(validated, query.pagination),
        count: result.rows.length,
        revision: undefined,
        hasNext: undefined,
      };
    }
    const page = query.pagination;
    const start = page ? page.pageIndex * page.pageSize : 0;
    if (
      (result.total !== undefined &&
        (!Number.isSafeInteger(result.total) ||
          result.total < 0 ||
          (validated.length > 0 && start + validated.length > result.total))) ||
      (page && validated.length > page.pageSize)
    ) {
      throw new Error('Table loader returned inconsistent page metadata.');
    }
    return {
      rows: validated,
      total: result.total,
      hasNext: result.hasNext,
      pageIndex: page?.pageIndex ?? 0,
      start,
      count: result.rows.length,
      revision: result.revision,
    };
  }

  const remoteOwner = () => [
    options.datasetKey?.(),
    options.load?.(),
    source.rows(),
    resolvedColumns(),
    source.rowKey(),
    options.locale?.(),
  ];
  const remote = createRemoteQuery(prepare, remoteOwner, () => options.cache?.() ?? true);
  const external = computed(() => {
    const page = options.externalPage?.();
    if (!page) return undefined;
    if (options.load?.()) throw new Error('externalPage cannot be combined with load.');
    validatePagination(page);
    if (
      !Number.isSafeInteger(page.total) ||
      page.total < 0 ||
      page.pageIndex > Math.max(0, Math.ceil(page.total / page.pageSize) - 1)
    ) {
      throw new Error('Invalid external Table page metadata.');
    }
    return page;
  });
  const mode = computed(() => !external() && (!!options.load?.() || delegated()));
  const query = computed<TableQuery>(() => {
    const page = external();
    if (page)
      return {
        pagination: { pageIndex: page.pageIndex, pageSize: page.pageSize },
        search: '',
        filters: null,
        sorting: page.sorting ?? [],
      };
    return mode() && remote.owned() ? (remote.state().query ?? localQuery()) : localQuery();
  });
  const seedSource = computed(() => ({
    initial: options.initialPage?.(),
    owner: remoteOwner(),
    query: defaultQuery(),
  }));
  const seed = linkedSignal<ReturnType<typeof seedSource>, ReturnType<typeof prepare> | undefined>({
    source: seedSource,
    computation: (candidate, previous) => {
      if (!candidate.initial) return undefined;
      if (previous && previous.source.initial === candidate.initial) {
        if (
          previous.value === undefined ||
          previous.source.query !== candidate.query ||
          candidate.owner.some((item, index) => !Object.is(item, previous.source.owner[index]))
        ) {
          return undefined;
        }
        return previous.value;
      }
      return prepare(candidate.initial, candidate.query);
    },
  });
  const status = computed(() => {
    if (!mode()) return 'idle';
    if (remote.owned()) return remote.state().status;
    return !delegated() && seed() ? 'ready' : 'idle';
  });
  const loadError = computed(() => (mode() && remote.owned() ? remote.state().error : undefined));
  const data = computed(() => {
    const externalPage = external();
    if (externalPage) {
      const rows = snapshot().rows;
      const start = externalPage.pageIndex * externalPage.pageSize;
      if (
        rows.length > externalPage.pageSize ||
        (rows.length && start + rows.length > externalPage.total)
      ) {
        throw new Error('External Table rows do not match page metadata.');
      }
      return {
        rows,
        start,
        pageIndex: externalPage.pageIndex,
        total: externalPage.total,
        hasNext: undefined,
      };
    }
    if (!mode()) return { ...local.view(), hasNext: undefined };
    const state = remote.owned() ? remote.state() : undefined;
    const page = query().pagination;
    const initial = !delegated() && !state?.query ? seed() : undefined;
    return (
      state?.result ??
      initial ?? {
        rows: [],
        total: undefined,
        hasNext: undefined,
        pageIndex: page?.pageIndex ?? 0,
        start: page ? page.pageIndex * page.pageSize : 0,
      }
    );
  });
  const acceptedColumns = computed(() => snapshot().columns);
  const columnsById = computed(
    () => new Map(acceptedColumns().map((column) => [column.id, column])),
  );
  const visibleColumns = computed(() => {
    const columns = acceptedColumns();
    return columns.some((column) => column.hidden)
      ? columns.filter((column) => !column.hidden)
      : columns;
  });
  const view = computed(() => ({ ...data(), columns: visibleColumns() }));

  /** Local or managed query update; external pages are controlled by their owner. */
  function setQuery(patch: Partial<TableQuery>): boolean {
    if (disposed || external()) return false;
    const previous = query();
    snapshot();
    const conditions: TableBehavior<TRow>[] = [];
    const search = patch.search?.trim() ?? previous.search;
    const sortCandidate = patch.sorting ?? previous.sorting;
    const filterCandidate = patch.filters === undefined ? previous.filters : patch.filters;
    const sortChanged =
      sortCandidate !== previous.sorting &&
      (sortCandidate.length !== previous.sorting.length ||
        sortCandidate.some((sort, index) => {
          const prior = previous.sorting[index];
          return !prior || sort.columnId !== prior.columnId || sort.direction !== prior.direction;
        }));
    const filterChanged =
      filterCandidate !== previous.filters &&
      JSON.stringify(filterKey(filterCandidate)) !== JSON.stringify(filterKey(previous.filters));
    const sorting = sortChanged ? sortCandidate : previous.sorting;
    const filters = filterChanged ? filterCandidate : previous.filters;
    if (search !== previous.search) conditions.push(options.searchable?.() ?? false);
    if (sortChanged) {
      const sorts = sorting.length ? sorting : previous.sorting;
      if (new Set(sorting.map(({ columnId }) => columnId)).size !== sorting.length) return false;
      for (const sort of sorts)
        conditions.push(columnsById().get(sort.columnId)?.sortable ?? false);
    }
    if (filterChanged) {
      const ids = filterColumns(filters ?? previous.filters);
      for (const id of ids) conditions.push(columnsById().get(id)?.filterable ?? false);
      if (!ids.length) conditions.push(true);
    }
    let page = patch.pagination === undefined ? previous.pagination : patch.pagination;
    if (page && patch.pagination === undefined && conditions.length)
      page = { ...page, pageIndex: 0 };
    if (
      patch.pagination !== undefined &&
      (page?.pageIndex !== previous.pagination?.pageIndex ||
        page?.pageSize !== previous.pagination?.pageSize)
    ) {
      conditions.push(options.pagination?.() ?? false);
      if (page && page.pageSize !== previous.pagination?.pageSize) page = { ...page, pageIndex: 0 };
    }
    validatePagination(page);
    if (!conditions.length || conditions.includes(false)) return false;
    const next = { search, sorting, filters, pagination: page };
    const shared = options.load?.();
    const handlers = [
      ...new Set(
        conditions.filter((item): item is TableQueryHandler<TRow> => typeof item === 'function'),
      ),
    ];
    if (handlers.length > 1 && !shared) return false;
    const dispatch = handlers.length === 1 ? handlers[0] : shared;
    requested.set(next);
    currentHandler = dispatch;
    delegated.set(dispatch !== undefined);
    if (dispatch) return remote.run(next, dispatch);
    remote.invalidate();
    return true;
  }

  /** Re-run a managed request. Returns false for consumer-owned or local rows. */
  function refresh(): boolean {
    if (disposed || external()) return false;
    const load = options.load?.() ?? currentHandler;
    if (!load) return false;
    const current = query();
    delegated.set(true);
    return remote.run(current, load, true);
  }

  return {
    snapshot,
    error,
    view,
    query,
    status,
    loadError,
    cleanupError: remote.cleanupError,
    setQuery,
    refresh,
    invalidateCache() {
      remote.invalidate();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      currentHandler = undefined;
      remote.dispose();
      requested.set(undefined);
      delegated.set(false);
    },
  };
}
