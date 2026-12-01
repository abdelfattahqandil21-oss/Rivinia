import { signal } from '@angular/core';
import { createLatestOperation, createResourceScope } from '@rivinia/core';
import type { TableQuery, TableQueryContext, TableQueryHandler, TableResult } from '@rivinia/table';
import { queryKey } from './query-key';
import { createTableCache, type TableCacheOptions } from './table-cache';

type Status = 'idle' | 'loading' | 'refreshing' | 'ready' | 'error' | 'stale';

export interface RemoteSnapshot<T> {
  readonly status: Status;
  readonly query: TableQuery | undefined;
  readonly result: T | undefined;
  readonly error: unknown;
}

function retireableContext<TRow>(
  query: TableQuery,
  signal: AbortSignal,
  onCleanupError: (error: unknown) => void,
  active: Omit<TableQueryContext<TRow>, 'query' | 'signal'> | undefined,
) {
  const context: TableQueryContext<TRow> = {
    query,
    signal,
    get current() {
      return active?.current ?? false;
    },
    commit: (result) => active?.commit(result) ?? false,
    fail: (error) => active?.fail(error) ?? false,
    onCleanup(cleanup) {
      if (active?.current) {
        active.onCleanup(cleanup);
        return;
      }
      try {
        cleanup();
      } catch (error) {
        onCleanupError(error);
      }
    },
  };
  return {
    context,
    retire() {
      active = undefined;
    },
  };
}

function cleanupReporter(owner: { readonly disposed: boolean }, publish: (error: unknown) => void) {
  return (error: unknown): void => {
    if (!owner.disposed) publish(error);
  };
}

export function createRemoteQuery<
  TRow,
  T extends {
    readonly count: number;
    readonly total: number | undefined;
    readonly revision: string | number | undefined;
  },
>(
  prepare: (result: TableResult<TRow>, query: TableQuery) => T,
  context: () => readonly unknown[],
  cacheOption: () => boolean | TableCacheOptions,
) {
  const latest = createLatestOperation();
  const state = signal<RemoteSnapshot<T>>({
    status: 'idle',
    query: undefined,
    result: undefined,
    error: undefined,
  });
  const cleanupError = signal<unknown>(undefined);
  const reportCleanupError = cleanupReporter(latest, cleanupError.set.bind(cleanupError));
  let owner: readonly unknown[] = [];
  let activeCleanup: (() => void) | undefined;
  let option: boolean | TableCacheOptions | undefined;
  let cache = createTableCache<{ readonly family: string; readonly result: T }>(false);

  function clearCache(): void {
    cache.clear();
  }

  function matches(candidate: readonly unknown[]): boolean {
    return (
      candidate.length === owner.length &&
      candidate.every((item, index) => Object.is(item, owner[index]))
    );
  }

  function isOwned(): boolean {
    return matches(context());
  }

  function run(
    query: TableQuery,
    handler: TableQueryHandler<TRow>,
    bypass = false,
    correct = true,
  ): boolean {
    if (latest.disposed) return false;
    const currentContext = context();
    const configured = cacheOption();
    if (configured !== option) {
      cache = createTableCache(configured);
      option = configured;
      clearCache();
    }
    const previousOwner = matches(currentContext);
    if (!previousOwner) {
      owner = currentContext;
      clearCache();
    }
    const op = latest.start();
    if (!op.current) return true;
    const key = queryKey(query);
    const family = queryKey({
      ...query,
      pagination: query.pagination && { ...query.pagination, pageIndex: 0 },
    });
    const cacheable = key.length <= 16_384;
    const hit = !bypass && cacheable ? cache.get(key) : undefined;
    if (hit && op.finish()) {
      state.set({ status: 'ready', query, result: hit.result, error: undefined });
      return true;
    }
    const previous = state();
    const sameQuery =
      previousOwner && previous.query !== undefined && queryKey(previous.query) === key;
    let previousResult = sameQuery ? previous.result : undefined;
    const scope = createResourceScope();
    const clean = () => {
      endpoint.retire();
      previousResult = undefined;
      if (activeCleanup === clean) activeCleanup = undefined;
      op.signal.removeEventListener('abort', clean);
      try {
        scope.dispose();
      } catch (error) {
        reportCleanupError(error);
      }
    };

    const owns = () => op.current && isOwned();
    const fail = (error: unknown): boolean => {
      if (!owns() || !op.finish()) return false;
      state.set({ status: 'error', query, result: previousResult, error });
      clean();
      return true;
    };
    const commit = (result: TableResult<TRow>): boolean => {
      if (!owns()) return false;
      let prepared: T;
      try {
        prepared = prepare(result, query);
      } catch (error) {
        return fail(error);
      }
      if (!owns()) return false;
      if (
        query.pagination &&
        prepared.total !== undefined &&
        query.pagination.pageIndex >=
          Math.max(1, Math.ceil(prepared.total / query.pagination.pageSize))
      ) {
        if (!correct)
          return fail(new Error('Table loader returned an out-of-range page after correction.'));
        if (!op.finish()) return false;
        clearCache();
        const pageIndex = Math.max(0, Math.ceil(prepared.total / query.pagination.pageSize) - 1);
        try {
          run({ ...query, pagination: { ...query.pagination, pageIndex } }, handler, true, false);
        } finally {
          clean();
        }
        return true;
      }
      if (!op.finish()) return false;
      if (result.kind === 'page') {
        if (
          cache.some(
            ({ family: savedFamily, result: saved }) =>
              savedFamily === family &&
              ((saved.total !== undefined &&
                prepared.total !== undefined &&
                saved.total !== prepared.total) ||
                (saved.revision !== undefined &&
                  prepared.revision !== undefined &&
                  saved.revision !== prepared.revision)),
          )
        )
          clearCache();
        if (cacheable) cache.set(key, { family, result: prepared }, prepared.count);
      }
      state.set({ status: 'ready', query, result: prepared, error: undefined });
      clean();
      return true;
    };
    const endpoint = retireableContext(query, op.signal, reportCleanupError, {
      get current() {
        return owns();
      },
      commit,
      fail,
      onCleanup(cleanup) {
        scope.own(cleanup);
      },
    });
    activeCleanup = clean;
    op.signal.addEventListener('abort', clean, { once: true });
    state.set({
      status: previousResult ? 'refreshing' : 'loading',
      query,
      result: previousResult,
      error: undefined,
    });

    try {
      handler(endpoint.context);
    } catch (error) {
      fail(error);
    }
    return true;
  }

  return {
    run,
    owned: isOwned,
    state: state.asReadonly(),
    cleanupError: cleanupError.asReadonly(),
    invalidate() {
      if (latest.disposed) return;
      const previous = activeCleanup;
      clearCache();
      state.update((value) => ({
        ...value,
        status: value.result ? 'stale' : 'idle',
        error: undefined,
      }));
      latest.cancel();
      previous?.();
    },
    dispose() {
      if (latest.disposed) return;
      latest.dispose();
      activeCleanup?.();
      clearCache();
      owner = [];
      state.set({ status: 'idle', query: undefined, result: undefined, error: undefined });
      cleanupError.set(undefined);
    },
  };
}
