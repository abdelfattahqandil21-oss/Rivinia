export interface TableCacheOptions {
  readonly maxEntries?: number;
  readonly maxRows?: number;
  readonly ttl?: number;
}

export function createTableCache<T>(option: boolean | TableCacheOptions) {
  const config = typeof option === 'object' ? option : {};
  const maxEntries = config.maxEntries ?? 10;
  const maxRows = config.maxRows ?? 1_000;
  const ttl = config.ttl ?? 30_000;
  if (![maxEntries, maxRows, ttl].every((value) => Number.isSafeInteger(value) && value >= 0)) {
    throw new Error('Table cache limits must be nonnegative safe integers.');
  }
  const items = new Map<
    string,
    { readonly result: T; readonly rows: number; readonly expires: number }
  >();
  let rows = 0;
  function remove(key: string): void {
    const entry = items.get(key);
    if (!entry) return;
    rows -= entry.rows;
    items.delete(key);
  }
  return {
    clear() {
      items.clear();
      rows = 0;
    },
    some(predicate: (result: T) => boolean): boolean {
      const now = Date.now();
      for (const [key, entry] of items) {
        if (entry.expires <= now) {
          remove(key);
        } else if (predicate(entry.result)) {
          return true;
        }
      }
      return false;
    },
    get(key: string): T | undefined {
      const entry = items.get(key);
      if (!entry) return undefined;
      if (entry.expires <= Date.now()) {
        remove(key);
        return undefined;
      }
      items.delete(key);
      items.set(key, entry);
      return entry.result;
    },
    set(key: string, result: T, count: number) {
      if (option === false || maxEntries === 0 || maxRows === 0 || ttl === 0 || count > maxRows)
        return;
      remove(key);
      items.set(key, { result, rows: count, expires: Date.now() + ttl });
      rows += count;
      for (const oldest of items.keys()) {
        if (items.size <= maxEntries && rows <= maxRows) break;
        remove(oldest);
      }
    },
  };
}
