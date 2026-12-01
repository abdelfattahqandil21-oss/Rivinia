export interface TableAggregation {
  readonly count: number;
  readonly sum: number;
  readonly minimum: number | undefined;
  readonly maximum: number | undefined;
  readonly average: number | undefined;
}

export function aggregateTableRows<TRow>(
  rows: readonly TRow[],
  select: (row: NoInfer<TRow>) => number | null | undefined,
): TableAggregation {
  let count = 0;
  let sum = 0;
  let minimum: number | undefined;
  let maximum: number | undefined;
  for (const row of rows) {
    const value = select(row);
    if (value == null || !Number.isFinite(value)) continue;
    count++;
    sum += value;
    minimum = minimum === undefined ? value : Math.min(minimum, value);
    maximum = maximum === undefined ? value : Math.max(maximum, value);
  }
  return { count, sum, minimum, maximum, average: count ? sum / count : undefined };
}
