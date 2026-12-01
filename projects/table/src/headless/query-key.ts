import type { TableFilter, TableQuery } from '@rivinia/table';

export function filterKey(filter: TableFilter | null): unknown {
  if (!filter) return null;
  if ('children' in filter) return [filter.operator, filter.children.map(filterKey)];
  if (!('value' in filter)) return [filter.columnId, filter.operator];
  const value = filter.value;
  if (
    (typeof value === 'number' && !Number.isFinite(value)) ||
    (value instanceof Date && !Number.isFinite(value.getTime()))
  ) {
    throw new Error('Table filters require finite numbers and valid dates.');
  }
  return [
    filter.columnId,
    filter.operator,
    value instanceof Date ? ['date', value.toISOString()] : value,
  ];
}

export function queryKey(query: TableQuery): string {
  return JSON.stringify([
    query.pagination?.pageIndex,
    query.pagination?.pageSize,
    query.sorting.map(({ columnId, direction }) => [columnId, direction]),
    filterKey(query.filters),
    query.search,
  ]);
}
