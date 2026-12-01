import '@angular/compiler';
import { signal } from '@angular/core';
import { tableColumn, type TableQueryContext, type TableRowKey } from '@rivinia/table';
import { createTable } from '@rivinia/table/headless';
import { describe, expect, it, vi } from 'vitest';

interface Row {
  id: number;
  name: string;
  value: number | null;
  detail: { date: Date };
}
const records: readonly Row[] = [
  { id: 1, name: 'BETA', value: 3, detail: { date: new Date('2026-01-01') } },
  { id: 2, name: 'Alpha', value: 5, detail: { date: new Date('2026-01-02') } },
  { id: 3, name: 'ALPHA 2', value: null, detail: { date: new Date('2026-01-03') } },
  { id: 4, name: 'gamma', value: 1, detail: { date: new Date('2026-01-04') } },
];
const factory = tableColumn<Row>();
const name = factory.accessor('name', { header: 'Name', sortable: true, filterable: true });
const value = factory.accessor('value', { header: 'Value', sortable: true, filterable: true });
const date = factory.computed('date', {
  header: 'Date',
  filterable: true,
  accessor: (row) => row.detail.date,
});
function source(rows: readonly Row[] = records) {
  return {
    rows: signal(rows),
    columns: signal([name, value, date]),
    rowKey: signal<TableRowKey<Row>>('id'),
  };
}
const pageAt = (pageIndex: number) => ({ pagination: { pageIndex, pageSize: 1 } });

describe('local query stages', () => {
  it('computes search, typed filter groups and stable sort before slicing', () => {
    const data = source();
    const table = createTable(data, {
      searchable: signal(true),
      pagination: signal(true),
      pageSize: signal(1),
    });
    expect(
      table.setQuery({
        search: ' alpha ',
        sorting: [{ columnId: 'value', direction: 'desc' }],
        filters: {
          operator: 'and',
          children: [
            { columnId: 'date', operator: 'gte', value: new Date('2026-01-02') },
            {
              operator: 'or',
              children: [
                { columnId: 'value', operator: 'gt', value: 3 },
                { columnId: 'value', operator: 'isNull' },
              ],
            },
          ],
        },
      }),
    ).toBe(true);
    expect(table.view().rows.map(({ id }) => id)).toEqual([2]);
    expect(table.view().total).toBe(2);
    expect(table.setQuery(pageAt(1))).toBe(true);
    expect(table.view().rows.map(({ id }) => id)).toEqual([3]);
    expect(data.rows()).toEqual(records);
  });

  it('does not re-evaluate sort and filter accessors on page changes', () => {
    const data = source();
    const accessor = vi.fn((row: Row) => row.value);
    data.columns.set([
      name,
      factory.computed('value', { header: 'Value', accessor, sortable: true, filterable: true }),
      date,
    ]);
    const table = createTable(data, { pagination: signal(true), pageSize: signal(1) });
    table.setQuery({
      sorting: [{ columnId: 'value', direction: 'asc' }],
      filters: { columnId: 'value', operator: 'ne', value: null },
    });
    expect(table.view().rows.map(({ id }) => id)).toEqual([4]);
    expect(accessor).toHaveBeenCalledTimes(7);
    table.setQuery(pageAt(1));
    expect(table.view().rows.map(({ id }) => id)).toEqual([1]);
    expect(accessor).toHaveBeenCalledTimes(7);
  });

  it('recalculates and clamps the displayed page after source replacement', () => {
    const data = source();
    const table = createTable(data, { pagination: signal(true), pageSize: signal(1) });
    table.setQuery(pageAt(3));
    const row = records[0];
    if (!row) throw new Error('Missing test row');
    data.rows.set([row]);
    expect(table.view().pageIndex).toBe(0);
    expect(table.view().rows[0]?.id).toBe(1);
  });
});

function remoteTable() {
  const data = source([]);
  const calls: TableQueryContext<Row>[] = [];
  const load = vi.fn((context: TableQueryContext<Row>) => {
    calls.push(context);
  });
  const table = createTable(data, {
    load: signal(load),
    pagination: signal(true),
    pageSize: signal(1),
  });
  function request(index: number) {
    const handle = calls[index];
    if (!handle) throw new Error('Missing request');
    return handle;
  }
  return { data, table, request, load };
}

describe('guarded remote queries', () => {
  it('supersedes pending results and errors on a cache hit', () => {
    const { table, request, load } = remoteTable();
    table.refresh();
    expect(request(0).commit({ kind: 'page', rows: records.slice(0, 1), total: 4 })).toBe(true);
    table.setQuery(pageAt(1));
    expect(table.status()).toBe('loading');
    table.setQuery(pageAt(0));
    expect(load).toHaveBeenCalledTimes(2);
    expect(request(1).signal.aborted).toBe(true);
    expect(request(1).commit({ kind: 'page', rows: records.slice(1, 2), total: 4 })).toBe(false);
    expect(request(1).fail(new Error('stale'))).toBe(false);
    expect(table.view().rows.map(({ id }) => id)).toEqual([1]);
    expect(table.loadError()).toBeUndefined();
  });

  it('retires work on invalidation and destroy and releases owned cleanup', () => {
    const { table, request } = remoteTable();
    const cleanup = vi.fn();
    table.refresh();
    request(0).onCleanup(cleanup);
    table.invalidateCache();
    expect(request(0).current).toBe(false);
    expect(request(0).commit({ kind: 'page', rows: [] })).toBe(false);
    expect(cleanup).toHaveBeenCalledTimes(1);
    table.refresh();
    request(1).onCleanup(cleanup);
    table.dispose();
    request(1).onCleanup(cleanup);
    expect(cleanup).toHaveBeenCalledTimes(3);
    expect(request(1).fail('late')).toBe(false);
    expect(table.refresh()).toBe(false);
  });

  it('invalidates cached pages when the collection total changes', () => {
    const { table, request, load } = remoteTable();
    table.refresh();
    request(0).commit({ kind: 'page', rows: records.slice(0, 1), total: 4 });
    table.setQuery(pageAt(1));
    request(1).commit({ kind: 'page', rows: records.slice(1, 2), total: 5 });
    table.setQuery(pageAt(0));
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('corrects the last available page once after deletion', () => {
    const { table, request } = remoteTable();
    table.setQuery(pageAt(3));
    expect(request(0).commit({ kind: 'page', rows: [], total: 3 })).toBe(true);
    expect(request(1).query.pagination?.pageIndex).toBe(2);
    expect(request(1).commit({ kind: 'page', rows: records.slice(2, 3), total: 3 })).toBe(true);
    expect(table.view().rows.map(({ id }) => id)).toEqual([3]);
    expect(table.query().pagination?.pageIndex).toBe(2);
  });

  it('calls a feature override once and does not process a returned remote page again', () => {
    const data = source([]);
    const shared = vi.fn();
    const replacement = vi.fn((context: TableQueryContext<Row>) => {
      context.commit({ kind: 'page', rows: records.slice(3), total: 1 });
    });
    const table = createTable(data, {
      searchable: signal(replacement),
      load: signal(shared),
      pagination: signal(true),
      pageSize: signal(1),
    });
    table.setQuery({ search: 'unmatched' });
    expect(replacement).toHaveBeenCalledTimes(1);
    expect(shared).not.toHaveBeenCalled();
    expect(table.view().rows.map(({ id }) => id)).toEqual([4]);
  });

  it('fences late results after a source replacement', () => {
    const { data, table, request } = remoteTable();
    table.refresh();
    data.rows.set([...records]);
    expect(request(0).commit({ kind: 'page', rows: records.slice(0, 1), total: 4 })).toBe(false);
    expect(table.view().rows).toEqual([]);
  });
});

describe('cache bounds and lifecycle stress', () => {
  it('evicts least-recently used pages, expires entries and fences dataset keys', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    try {
      const load = vi.fn((ctx: TableQueryContext<Row>) => {
        const index = ctx.query.pagination?.pageIndex ?? 0;
        ctx.commit({ kind: 'page', rows: records.slice(index, index + 1), total: records.length });
      });
      const datasetKey = signal<string | undefined>('one');
      const table = createTable(source([]), {
        load: signal(load),
        datasetKey,
        pagination: signal(true),
        pageSize: signal(1),
        cache: signal({ maxEntries: 2, maxRows: 2, ttl: 20 }),
      });
      table.refresh();
      table.setQuery(pageAt(1));
      table.setQuery(pageAt(0));
      table.setQuery(pageAt(2));
      expect(load).toHaveBeenCalledTimes(3);
      table.setQuery(pageAt(1));
      expect(load).toHaveBeenCalledTimes(4);
      clock.mockReturnValue(20);
      table.setQuery(pageAt(2));
      expect(load).toHaveBeenCalledTimes(5);
      datasetKey.set('two');
      table.setQuery(pageAt(1));
      expect(load).toHaveBeenCalledTimes(6);
    } finally {
      clock.mockRestore();
    }
  });

  it('exercises 1,000 transitions and synchronous release across 100 owners', () => {
    let loads = 0;
    let cleanups = 0;
    for (let instance = 0; instance < 100; instance++) {
      const load = (ctx: TableQueryContext<Row>) => {
        loads++;
        const index = ctx.query.pagination?.pageIndex ?? 0;
        ctx.commit({ kind: 'page', rows: records.slice(index, index + 1), total: records.length });
        ctx.onCleanup(() => {
          cleanups++;
        });
      };
      const table = createTable(source([]), {
        load: signal(load),
        pagination: signal(true),
        pageSize: signal(1),
        cache: signal({ maxEntries: 2 }),
      });
      table.refresh();
      for (let iteration = 0; iteration < 10; iteration++) {
        const page = (iteration + 1) % 4;
        expect(table.setQuery(pageAt(page))).toBe(true);
        expect(table.view().rows[0]?.id).toBe(page + 1);
      }
      table.dispose();
    }
    expect(loads).toBe(1100);
    expect(cleanups).toBe(loads);
  });
});

it('reuses the first page after visiting the second and hundredth pages of a large dataset', () => {
  const load = vi.fn((ctx: TableQueryContext<Row>) => {
    const page = ctx.query.pagination?.pageIndex ?? 0;
    ctx.commit({
      kind: 'page',
      total: 1_000_000,
      rows: [{ id: page, name: String(page), value: page, detail: { date: new Date(0) } }],
      revision: 'current',
    });
  });
  const table = createTable(source([]), {
    load: signal(load),
    pagination: signal(true),
    pageSize: signal(1),
  });
  table.refresh();
  table.setQuery(pageAt(1));
  table.setQuery(pageAt(99));
  table.setQuery(pageAt(0));
  expect(table.view().total).toBe(1_000_000);
  expect(table.view().rows[0]?.id).toBe(0);
  expect(load).toHaveBeenCalledTimes(3);
});

it('retires a completed refresh context and still executes late cleanup once', () => {
  const { table, request } = remoteTable();
  table.refresh();
  expect(request(0).commit({ kind: 'page', rows: records.slice(0, 1), total: 4 })).toBe(true);
  table.refresh();
  const terminal = request(1);
  const cleanup = vi.fn();
  terminal.onCleanup(cleanup);
  expect(terminal.commit({ kind: 'page', rows: records.slice(1, 2), total: 4 })).toBe(true);
  expect(terminal.current).toBe(false);
  expect(terminal.fail(new Error('obsolete'))).toBe(false);
  expect(terminal.commit({ kind: 'rows', rows: [] })).toBe(false);
  expect(cleanup).toHaveBeenCalledTimes(1);
  terminal.onCleanup(() => {
    throw new Error('late cleanup');
  });
  expect(table.cleanupError()).toEqual(new Error('late cleanup'));
  expect(table.view().rows[0]?.id).toBe(2);
});

it('cancels 1,000 unfinished transitions and rejects every delayed completion', () => {
  const { table, request } = remoteTable();
  let subscriptions = 0;
  let cancelled = 0;
  function subscribe(index: number): void {
    const operation = request(index);
    subscriptions++;
    operation.signal.addEventListener(
      'abort',
      () => {
        cancelled++;
      },
      { once: true },
    );
    operation.onCleanup(() => {
      subscriptions--;
    });
  }
  table.refresh();
  subscribe(0);
  for (let page = 1; page <= 1_000; page++) {
    expect(table.setQuery(pageAt(page))).toBe(true);
    subscribe(page);
    expect(subscriptions).toBe(1);
    expect(request(page - 1).commit({ kind: 'page', rows: [] })).toBe(false);
    expect(request(page - 1).fail('delayed failure')).toBe(false);
    expect(table.status()).toBe('loading');
  }
  table.dispose();
  expect(subscriptions).toBe(0);
  expect(cancelled).toBe(1001);
  expect(request(1000).commit({ kind: 'page', rows: [] })).toBe(false);
  expect(table.refresh()).toBe(false);
  expect(table.view().rows).toEqual([]);
});

it('invalidates a cached query family when the collection revision changes without changing total', () => {
  const { table, request, load } = remoteTable();
  table.refresh();
  request(0).commit({ kind: 'page', rows: records.slice(0, 1), total: 4, revision: 'old' });
  table.setQuery(pageAt(1));
  request(1).commit({ kind: 'page', rows: records.slice(1, 2), total: 4, revision: 'new' });
  table.setQuery(pageAt(0));
  expect(load).toHaveBeenCalledTimes(3);
  expect(request(2).fail('temporary')).toBe(true);
  expect(table.loadError()).toBe('temporary');
  table.refresh();
  expect(request(2).fail('obsolete')).toBe(false);
  expect(table.status()).toBe('loading');
  expect(
    request(3).commit({ kind: 'page', rows: records.slice(0, 1), total: 4, revision: 'new' }),
  ).toBe(true);
  expect(table.status()).toBe('ready');
});

it('rejects invalid initial page sizes before publishing or dispatching a query', () => {
  for (const pageSize of [0, -1, 1.5, NaN, Infinity]) {
    const load = vi.fn();
    const table = createTable(source([]), {
      load: signal(load),
      pagination: signal(true),
      pageSize: signal(pageSize),
    });
    expect(() => table.query()).toThrow(/pagination/);
    expect(() => table.refresh()).toThrow(/pagination/);
    expect(load).not.toHaveBeenCalled();
    table.dispose();
  }
});

it('rejects invalid numeric and date filters without superseding pending work', () => {
  const { table, request, load } = remoteTable();
  table.refresh();
  for (const filter of [
    { columnId: 'value', operator: 'eq', value: NaN },
    { columnId: 'value', operator: 'gt', value: Infinity },
    { columnId: 'date', operator: 'eq', value: new Date(NaN) },
  ] as const) {
    expect(() => table.setQuery({ filters: filter })).toThrow(/finite numbers and valid dates/);
    expect(request(0).current).toBe(true);
    expect(table.query().filters).toBeNull();
    expect(table.status()).toBe('loading');
  }
  expect(load).toHaveBeenCalledTimes(1);
  expect(request(0).commit({ kind: 'page', rows: records.slice(0, 1), total: 4 })).toBe(true);
  table.dispose();
});

it('does not reuse an initial page across observed dataset changes', () => {
  const datasetKey = signal('one');
  const initialPage = signal({ kind: 'page' as const, rows: records.slice(0, 1), total: 4 });
  const table = createTable(source([]), {
    load: signal(vi.fn()),
    datasetKey,
    initialPage,
    pagination: signal(true),
    pageSize: signal(1),
  });
  expect(table.view().rows.map(({ id }) => id)).toEqual([1]);
  expect(table.status()).toBe('ready');
  datasetKey.set('two');
  expect(table.view().rows).toEqual([]);
  expect(table.status()).toBe('idle');
  datasetKey.set('one');
  expect(table.view().rows).toEqual([]);
  initialPage.set({ kind: 'page', rows: records.slice(1, 2), total: 4 });
  expect(table.view().rows.map(({ id }) => id)).toEqual([2]);
  expect(table.status()).toBe('ready');
  table.dispose();
});

it('does not report ready for an obsolete seed after managed loading has started', () => {
  const datasetKey = signal('one');
  const initialPage = signal({ kind: 'page' as const, rows: records.slice(0, 1), total: 4 });
  const table = createTable(source([]), {
    load: signal(vi.fn()),
    datasetKey,
    initialPage,
    pagination: signal(true),
    pageSize: signal(1),
  });
  expect(table.status()).toBe('ready');
  expect(table.refresh()).toBe(true);
  expect(table.status()).toBe('loading');
  datasetKey.set('two');
  expect(table.view().rows).toEqual([]);
  expect(table.status()).toBe('idle');
  table.dispose();
});
