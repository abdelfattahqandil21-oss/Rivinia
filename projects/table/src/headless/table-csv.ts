import { resolveTableHeader } from '@rivinia/table';
import type { TableColumn } from '@rivinia/table';

function escape(value: unknown): string {
  if (value == null) return '';
  const text =
    value instanceof Date
      ? Number.isFinite(value.getTime())
        ? value.toISOString()
        : ''
      : typeof value === 'object'
        ? JSON.stringify(value) || ''
        : typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean' ||
            typeof value === 'bigint'
          ? String(value)
          : '';
  const neutralized =
    typeof value === 'string' && /^[\s\uFEFF]*[=+@-]/.test(text) ? "'" + text : text;
  return /[",\r\n]/.test(neutralized) ? '"' + neutralized.replaceAll('"', '""') + '"' : neutralized;
}

export function exportTableCsv<TRow>(
  rows: readonly TRow[],
  columns: readonly TableColumn<NoInfer<TRow>>[],
): string {
  const visible = columns.filter((column) => !column.hidden);
  const lines = [visible.map((column) => escape(resolveTableHeader(column.header))).join(',')];
  for (const row of rows)
    lines.push(visible.map((column) => escape(column.accessor(row))).join(','));
  return lines.join('\r\n');
}
