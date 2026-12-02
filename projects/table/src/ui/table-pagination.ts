export type TablePageToken = number | 'ellipsis';

export interface TablePageSizeContext {
  readonly pageSize: number;
  readonly options: readonly number[];
  readonly setPageSize: (value: number | string) => void;
}

export interface TablePaginationLabels {
  readonly firstPage: string;
  readonly previousPage: string;
  readonly nextPage: string;
  readonly lastPage: string;
  readonly pageSize: string;
  readonly page: string;
  readonly showing: string;
  readonly of: string;
}

export const DEFAULT_TABLE_PAGINATION_LABELS: TablePaginationLabels = {
  firstPage: 'First page',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  lastPage: 'Last page',
  pageSize: 'Rows per page',
  page: 'Page',
  showing: 'Showing',
  of: 'of',
};

export function resolveTablePageSizeOptions(
  options: readonly number[],
  currentPageSize: number,
): readonly number[] {
  const valid = options.filter((value) => Number.isSafeInteger(value) && value > 0);
  if (Number.isSafeInteger(currentPageSize) && currentPageSize > 0) valid.push(currentPageSize);
  return [...new Set(valid)].sort((left, right) => left - right);
}

/** Returns compact, one-based page tokens. Ellipses are presentation-only. */
export function createTablePageTokens(
  pageIndex: number,
  pageCount: number,
): readonly TablePageToken[] {
  if (!Number.isSafeInteger(pageCount) || pageCount <= 0) return [];

  const current = Math.min(
    pageCount,
    Math.max(1, Number.isSafeInteger(pageIndex) ? pageIndex + 1 : 1),
  );

  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  if (current <= 4) return [1, 2, 3, 4, 5, 'ellipsis', pageCount];
  if (current >= pageCount - 3) {
    return [1, 'ellipsis', pageCount - 4, pageCount - 3, pageCount - 2, pageCount - 1, pageCount];
  }

  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', pageCount];
}
