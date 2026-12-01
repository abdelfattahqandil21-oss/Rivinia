import { computed, type Signal } from '@angular/core';
import type { TableColumn, TableFilter, TableQuery } from '@rivinia/table';
import type { TableSnapshot } from './table-state';

type Comparable = string | number | boolean | Date;
type RowEntry<TRow> = TableSnapshot<TRow>['rows'][number];

function comparable(value: unknown): value is Comparable {
  return (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value)) ||
    (value instanceof Date && Number.isFinite(value.getTime()))
  );
}

function compare(
  value: Comparable,
  other: Comparable,
  collator: Intl.Collator,
): number | undefined {
  if (typeof value === 'string' && typeof other === 'string') return collator.compare(value, other);
  if (typeof value === 'number' && typeof other === 'number') return value - other;
  if (typeof value === 'boolean' && typeof other === 'boolean')
    return Number(value) - Number(other);
  if (value instanceof Date && other instanceof Date) return value.getTime() - other.getTime();
  return undefined;
}

function searchableText(value: unknown): string | undefined {
  if (!comparable(value)) return undefined;
  return value instanceof Date ? value.toISOString() : String(value);
}

export function filterColumns(filter: TableFilter | null): readonly string[] {
  const ids = new Set<string>();
  function visit(node: TableFilter): void {
    if ('children' in node) {
      for (const child of node.children) visit(child);
    } else {
      ids.add(node.columnId);
    }
  }
  if (filter) visit(filter);
  return [...ids];
}

function compileFilter<TRow>(
  node: TableFilter,
  columns: ReadonlyMap<string, TableColumn<TRow>>,
  locale: string,
  collator: Intl.Collator,
): (row: TRow) => boolean {
  if ('children' in node) {
    const children = node.children.map((child) => compileFilter(child, columns, locale, collator));
    return node.operator === 'and'
      ? (row) => children.every((filter) => filter(row))
      : (row) => children.some((filter) => filter(row));
  }
  const accessor = columns.get(node.columnId)?.accessor;
  if (!accessor) return () => false;
  if (node.operator === 'isNull') return (row) => accessor(row) == null;
  const operand = node.value;
  return (row) => {
    const value = accessor(row);
    if (typeof operand === 'string' && typeof value === 'string') {
      const term = operand.toLocaleLowerCase(locale);
      const text = value.toLocaleLowerCase(locale);
      if (node.operator === 'contains') return text.includes(term);
      if (node.operator === 'startsWith') return text.startsWith(term);
      if (node.operator === 'endsWith') return text.endsWith(term);
    }
    const relation =
      comparable(value) && comparable(operand) ? compare(value, operand, collator) : undefined;
    const equal = relation === 0 || (operand === null && value == null);
    switch (node.operator) {
      case 'eq':
        return equal;
      case 'ne':
        return !equal;
      case 'lt':
        return relation !== undefined && relation < 0;
      case 'lte':
        return relation !== undefined && relation <= 0;
      case 'gt':
        return relation !== undefined && relation > 0;
      case 'gte':
        return relation !== undefined && relation >= 0;
      default:
        return false;
    }
  };
}

export function createLocalQuery<TRow>(
  source: Signal<TableSnapshot<TRow>>,
  query: Signal<TableQuery>,
  locale: () => string,
) {
  const search = computed(() => query().search);
  const filters = computed(() => query().filters);
  const sorting = computed(() => query().sorting);
  const pagination = computed(() => query().pagination);
  const columns = computed(() => source().columns);
  const indexed = computed(() => new Map(columns().map((column) => [column.id, column])));
  const collator = computed(() => new Intl.Collator(locale(), { sensitivity: 'base' }));
  const searched = computed(() => {
    const rows = source().rows;
    const term = search();
    if (!term) return rows;
    const language = locale();
    const needle = term.toLocaleLowerCase(language);
    const accessors = columns().filter((column) => !column.hidden && column.searchable !== false);
    return rows.filter(({ row }) =>
      accessors.some((column) =>
        searchableText(column.accessor(row))?.toLocaleLowerCase(language).includes(needle),
      ),
    );
  });
  const filtered = computed(() => {
    const rows = searched();
    const filter = filters();
    if (!filter) return rows;
    const matches = compileFilter(filter, indexed(), locale(), collator());
    return rows.filter(({ row }) => matches(row));
  });
  const sorted = computed(() => {
    const rows = filtered();
    const order = sorting();
    if (order.length === 0) return rows;
    const byId = indexed();
    const intl = collator();
    const criteria = order.flatMap(({ columnId, direction }) => {
      const column = byId.get(columnId);
      return column ? [{ accessor: column.accessor, direction }] : [];
    });
    if (!criteria.length) return rows;
    const evaluated = rows.map((entry) => ({
      entry,
      values: criteria.map(({ accessor }) => accessor(entry.row)),
    }));
    evaluated.sort((left, right) => {
      for (const [index, { direction }] of criteria.entries()) {
        const a = left.values[index];
        const b = right.values[index];
        const knownA = comparable(a);
        const knownB = comparable(b);
        if (knownA !== knownB) return knownA ? -1 : 1;
        if (knownA && knownB) {
          const result =
            compare(a, b, intl) ?? (typeof a < typeof b ? -1 : Number(typeof a > typeof b));
          if (result) return direction === 'asc' ? result : -result;
        }
      }
      return 0;
    });
    return evaluated.map(({ entry }) => entry);
  });
  const view = computed(() => sliceResolvedRows(sorted(), pagination()));
  return { view };
}

export function sliceResolvedRows<TRow>(
  rows: readonly RowEntry<TRow>[],
  page: TableQuery['pagination'],
) {
  const pageIndex = page
    ? Math.min(page.pageIndex, Math.max(0, Math.ceil(rows.length / page.pageSize) - 1))
    : 0;
  const start = page ? pageIndex * page.pageSize : 0;
  return {
    rows: page ? rows.slice(start, start + page.pageSize) : rows,
    total: rows.length,
    pageIndex,
    start,
  };
}
