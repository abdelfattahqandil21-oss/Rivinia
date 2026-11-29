import { signal } from '@angular/core';
import { createLatestOperation } from '@rivinia/core';
import type { CollectionKey } from '@rivinia/core';
import type { RiviniaSelectOption } from '@rivinia/select';

export interface SelectPage<T> {
  readonly options: readonly RiviniaSelectOption<CollectionKey, T>[];
  readonly nextCursor: string | null;
  readonly total?: number;
}
export interface SelectDataRequest {
  readonly query: string;
  readonly cursor: string | null;
  readonly signal: AbortSignal;
}
export type SelectDataStatus = 'idle' | 'initial' | 'searching' | 'more' | 'ready' | 'error';
export interface SelectDataState<T> extends SelectPage<T> {
  readonly query: string;
  readonly status: SelectDataStatus;
  readonly error?: unknown;
}

/** Explicit, consumer-owned loader. No request on construction, no cache or retry. */
export function createRiviniaSelectData<T>(
  load: (request: SelectDataRequest) => Promise<SelectPage<T>>,
) {
  const operations = createLatestOperation();
  const acceptedCursors = new Set<string>();
  const state = signal<SelectDataState<T>>({
    query: '',
    options: [],
    nextCursor: null,
    status: 'idle',
  });
  async function request(query: string, cursor: string | null, append: boolean): Promise<boolean> {
    if (operations.disposed) return false;
    const previous = state();
    const operation = operations.start();
    if (!operation.current) return false;
    if (!append) acceptedCursors.clear();
    state.set({
      query,
      options: append ? previous.options : [],
      nextCursor: cursor,
      ...(append && previous.total !== undefined ? { total: previous.total } : {}),
      status: append ? 'more' : query ? 'searching' : 'initial',
    });
    try {
      const page = await load({ query, cursor, signal: operation.signal });
      const options = append ? [...previous.options, ...page.options] : [...page.options];
      const keys = new Set<CollectionKey>();
      for (const { key } of options) {
        if (
          keys.has(key) ||
          (typeof key !== 'string' && (typeof key !== 'number' || !Number.isFinite(key)))
        )
          throw new Error('Invalid or duplicate page identity.');
        keys.add(key);
      }
      if (
        page.nextCursor !== null &&
        (page.nextCursor === cursor || acceptedCursors.has(page.nextCursor))
      )
        throw new Error('Page cursor did not advance.');
      const total = page.total === undefined && append ? previous.total : page.total;
      if (total !== undefined && (!Number.isInteger(total) || total < options.length))
        throw new Error('Invalid server total.');
      if (!operation.finish()) return false;
      if (page.nextCursor !== null) acceptedCursors.add(page.nextCursor);
      state.set({
        query,
        options,
        nextCursor: page.nextCursor,
        ...(total === undefined ? {} : { total }),
        status: 'ready',
      });
      return true;
    } catch (error) {
      if (!operation.finish()) return false;
      state.set({
        query,
        options: append ? previous.options : [],
        nextCursor: cursor,
        ...(append && previous.total !== undefined ? { total: previous.total } : {}),
        status: 'error',
        error,
      });
      return false;
    }
  }
  return {
    state: state.asReadonly(),
    search: (query: string) => request(query, null, false),
    more: () => {
      const current = state();
      return current.nextCursor !== null &&
        (current.status === 'ready' || current.status === 'error')
        ? request(current.query, current.nextCursor, true)
        : Promise.resolve(false);
    },
    cancel: () => {
      if (operations.disposed) return;
      acceptedCursors.clear();
      state.set({ query: '', options: [], nextCursor: null, status: 'idle' });
      operations.cancel();
    },
    dispose: () => {
      if (operations.disposed) return;
      acceptedCursors.clear();
      state.set({ query: '', options: [], nextCursor: null, status: 'idle' });
      operations.dispose();
    },
  };
}
