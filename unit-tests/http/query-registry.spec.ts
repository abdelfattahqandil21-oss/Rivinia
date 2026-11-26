import {
  createEnvironmentInjector,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, expect, expectTypeOf, it, vi } from 'vitest';
import {
  createRiviniaQueryRegistry,
  defineRiviniaQuery,
  type QueryRegistryOptions,
  type QueryState,
} from '../../projects/http/src/query/public-api';

function registry(options: QueryRegistryOptions = {}) {
  return createRiviniaQueryRegistry({
    ...options,
    injector: options.injector ?? TestBed.inject(Injector),
  });
}
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
});

it('acquires without I/O, shares only in-flight work and never caches completed data by default', async () => {
  const source = new Subject<number>();
  const load = vi.fn(() => source);
  const definition = defineRiviniaQuery({ load });
  const r = registry();
  const a = r.acquire(definition, [1]);
  const b = r.acquire(definition, [1]);
  expect(load).not.toHaveBeenCalled();
  expect(a.fetch()).toBe('started');
  expect(b.fetch()).toBe('joined');
  expect([r.entryCount(), r.observerCount(), r.pendingCount()]).toEqual([1, 2, 1]);
  a.release();
  expect(a.state()).toEqual({ status: 'released' });
  expect(a.refresh()).toBe('released');
  expect(source.observed).toBe(true);
  source.next(0);
  await Promise.resolve();
  expect(b.state()).toMatchObject({ status: 'success', data: 0 });
  expect(r.pendingCount()).toBe(0);
  expect(b.fetch()).toBe('started');
  expect(load).toHaveBeenCalledTimes(2);
  b.release();
  expect(source.observed).toBe(false);
  expect([r.entryCount(), r.observerCount(), r.pendingCount()]).toEqual([0, 0, 0]);
});

it('does not share across definition, key or registry identities', () => {
  const load = vi.fn(() => NEVER);
  const definition = defineRiviniaQuery({ load });
  const other = defineRiviniaQuery({ load });
  const r = registry(),
    second = registry();
  for (const h of [
    r.acquire(definition, [1]),
    r.acquire(definition, ['1']),
    r.acquire(other, [1]),
    second.acquire(definition, [1]),
  ])
    expect(h.fetch()).toBe('started');
  expect(load).toHaveBeenCalledTimes(4);
  expect(r.entryCount()).toBe(3);
  expect(second.entryCount()).toBe(1);
  expect(() => r.acquire({ ...definition }, [1])).toThrow();
});

it('copies keys, explicitly opts into freshness and expires from final release', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(1000);
  const load = vi.fn((key: readonly number[]) => of(key[0]));
  const definition = defineRiviniaQuery({ load, retention: { staleTime: 50, gcTime: 100 } });
  const r = registry();
  const key = [1];
  const a = r.acquire(definition, key);
  key[0] = 2;
  expect(a.fetch()).toBe('started');
  await Promise.resolve();
  expect(a.state()).toMatchObject({ status: 'success', data: 1 });
  expect(a.fetch()).toBe('fresh');
  a.release();
  vi.advanceTimersByTime(49);
  const b = r.acquire(definition, [1]);
  expect(b.fetch()).toBe('fresh');
  vi.advanceTimersByTime(1);
  expect(b.fetch()).toBe('started');
  await Promise.resolve();
  b.release();
  vi.advanceTimersByTime(99);
  expect(r.entryCount()).toBe(1);
  vi.advanceTimersByTime(1);
  expect(r.entryCount()).toBe(0);
  expect(load).toHaveBeenCalledTimes(2);
});

it('bounds work and observers, preserves state on rejection and evicts oldest inactive success', async () => {
  const r = registry({ maxEntries: 2, maxInFlight: 1, maxObservers: 2 });
  const slow = defineRiviniaQuery({ load: () => NEVER });
  const a = r.acquire(slow, [1]);
  const b = r.acquire(slow, [2]);
  expect(a.fetch()).toBe('started');
  expect(b.fetch()).toBe('capacity');
  expect(b.state()).toEqual({ status: 'idle' });
  expect(() => r.acquire(slow, [1])).toThrow(RangeError);
  a.release();
  b.release();
  const retained = defineRiviniaQuery({
    load: () => of(1),
    retention: { staleTime: 50, gcTime: 5000 },
  });
  for (const key of [1, 2]) {
    const h = r.acquire(retained, [key]);
    h.fetch();
    await Promise.resolve();
    h.release();
  }
  const active = r.acquire(retained, [3]);
  expect(r.entryCount()).toBe(2);
  const second = r.acquire(retained, [2]);
  expect(second.state()).toMatchObject({ status: 'success' });
  expect(active.state()).toEqual({ status: 'idle' });
});

it('refresh supersedes old work in its existing slot and invalidation never refetches', async () => {
  const first = new Subject<number>(),
    second = new Subject<number>();
  let calls = 0;
  const load = vi.fn(() => (++calls === 1 ? first : second));
  const definition = defineRiviniaQuery({ load });
  const r = registry({ maxInFlight: 1 });
  const h = r.acquire(definition, []);
  h.fetch();
  expect(h.refresh()).toBe('started');
  expect(first.observed).toBe(false);
  expect(r.pendingCount()).toBe(1);
  first.next(10);
  second.next(20);
  await Promise.resolve();
  expect(h.state()).toMatchObject({ status: 'success', data: 20 });
  h.invalidate();
  expect(h.state()).toEqual({ status: 'idle' });
  expect(load).toHaveBeenCalledTimes(2);
});

it('clears identity and all handles before user teardown, and blocks reentrant admission', async () => {
  const r = registry();
  let rejected = false;
  const definition = defineRiviniaQuery({
    load: () =>
      new Observable<number>(() => () => {
        expect([r.entryCount(), r.observerCount(), r.pendingCount()]).toEqual([0, 0, 0]);
        try {
          r.acquire(defineRiviniaQuery({ load: () => of(1) }), []);
        } catch {
          rejected = true;
        }
      }),
  });
  const a = r.acquire(definition, []),
    b = r.acquire(definition, []);
  a.fetch();
  r.clear();
  expect(rejected).toBe(true);
  await Promise.resolve();
  expect(a.state()).toEqual({ status: 'released' });
  expect(b.fetch()).toBe('released');
  expect(r.acquire(definition, []).state()).toEqual({ status: 'idle' });
});

it('handles reentrant refresh and owner clear inside the loader', async () => {
  const r = registry();
  let calls = 0;
  const definition = defineRiviniaQuery({
    load: () => {
      if (++calls === 1) handle.refresh();
      return of(calls);
    },
  });
  const handle = r.acquire(definition, []);
  handle.fetch();
  await Promise.resolve();
  expect(handle.state()).toMatchObject({ status: 'success', data: 2 });
  const clears = r.acquire(
    defineRiviniaQuery({
      load: () => {
        r.clear();
        return of(1);
      },
    }),
    [],
  );
  clears.fetch();
  await Promise.resolve();
  expect(clears.state()).toEqual({ status: 'released' });
  expect(r.entryCount()).toBe(0);
});

it('preserves raw failures and undefined and isolates deadline settlement', async () => {
  vi.useFakeTimers();
  const error = new Error('raw');
  let mode = 0;
  const definition = defineRiviniaQuery({
    load: () => (mode === 0 ? throwError(() => error) : mode === 1 ? of(undefined) : NEVER),
    timeoutMs: 10,
  });
  const r = registry();
  const h = r.acquire(definition, []);
  h.fetch();
  await Promise.resolve();
  const state = h.state();
  expect(state.status === 'error' && state.error).toBe(error);
  mode = 1;
  h.fetch();
  await Promise.resolve();
  expect(h.state()).toMatchObject({ status: 'success', data: undefined });
  mode = 2;
  h.fetch();
  vi.advanceTimersByTime(10);
  await Promise.resolve();
  expect(h.state()).toEqual({ status: 'timed-out' });
  expect(r.pendingCount()).toBe(0);
});

it('rejects server activation and releases owner-scoped browser work on destruction', () => {
  const parent = TestBed.inject(EnvironmentInjector);
  const server = createEnvironmentInjector([{ provide: PLATFORM_ID, useValue: 'server' }], parent);
  const browser = createEnvironmentInjector(
    [{ provide: PLATFORM_ID, useValue: 'browser' }],
    parent,
  );
  try {
    expect(() => createRiviniaQueryRegistry({ injector: server.get(Injector) })).toThrow();
    const r = createRiviniaQueryRegistry({ injector: browser.get(Injector) });
    const source = new Subject<number>();
    const definition = defineRiviniaQuery({ load: () => source });
    const h = r.acquire(definition, []);
    h.fetch();
    browser.destroy();
    expect(source.observed).toBe(false);
    expect(h.state()).toEqual({ status: 'released' });
    expect(() => r.acquire(definition, [])).toThrow();
  } finally {
    server.destroy();
    if (!browser.destroyed) browser.destroy();
  }
});

function typedContracts() {
  const definition = defineRiviniaQuery({ load: (key: readonly [number, string]) => of(key[0]) });
  const r = registry();
  const handle = r.acquire(definition, [1, 'ar']);
  expectTypeOf(handle.state()).toEqualTypeOf<QueryState<number>>();
  // @ts-expect-error Key tuple must match the definition, not infer from acquisition.
  r.acquire(definition, ['1', 'ar']);
  expectTypeOf(handle.state).toEqualTypeOf<import('@angular/core').Signal<QueryState<number>>>();
}
it('preserves inferred key and result types', () => {
  expectTypeOf(typedContracts).toBeFunction();
});

it('preserves a new generation admitted during invalidation teardown', async () => {
  const r = registry({ maxInFlight: 1 });
  const second = new Subject<number>();
  let calls = 0;
  let decision: string | undefined;
  const definition = defineRiviniaQuery({
    load: () => {
      if (++calls !== 1) return second;
      return new Observable<number>(() => () => {
        decision = handle.fetch();
      });
    },
  });
  const handle = r.acquire(definition, []);
  handle.fetch();
  handle.invalidate();
  expect(decision).toBe('started');
  expect(second.observed).toBe(true);
  expect(r.pendingCount()).toBe(1);
  second.next(42);
  await Promise.resolve();
  expect(handle.state()).toMatchObject({ status: 'success', data: 42 });
  expect(r.pendingCount()).toBe(0);
});

it('preserves successful display when a fresh request exceeds registry capacity', async () => {
  const r = registry({ maxInFlight: 1 });
  const a = r.acquire(defineRiviniaQuery({ load: () => of(7) }), []);
  a.fetch();
  await Promise.resolve();
  const before = a.state();
  expect(before).toMatchObject({ status: 'success', data: 7 });
  const b = r.acquire(defineRiviniaQuery({ load: () => NEVER }), []);
  b.fetch();
  expect(a.fetch()).toBe('capacity');
  expect(a.refresh()).toBe('capacity');
  expect(a.state()).toBe(before);
  expect(r.pendingCount()).toBe(1);
});

it('clears retained identity data and active handles without reusing old values', async () => {
  const r = registry();
  let value = 1;
  const definition = defineRiviniaQuery({
    load: () => of(value),
    retention: { staleTime: 10000, gcTime: 10000 },
  });
  const retained = r.acquire(definition, ['scope']);
  retained.fetch();
  await Promise.resolve();
  retained.release();
  const source = new Subject<number>();
  const active = r.acquire(defineRiviniaQuery({ load: () => source }), []);
  active.fetch();
  r.clear();
  value = 2;
  expect(active.state()).toEqual({ status: 'released' });
  expect(source.observed).toBe(false);
  expect(retained.state()).toEqual({ status: 'released' });
  expect([r.entryCount(), r.observerCount(), r.pendingCount()]).toEqual([0, 0, 0]);
  const next = r.acquire(definition, ['scope']);
  expect(next.state()).toEqual({ status: 'idle' });
  expect(next.fetch()).toBe('started');
  await Promise.resolve();
  expect(next.state()).toMatchObject({ status: 'success', data: 2 });
});

it('cancels the inactive retention timer when the registry is disposed', async () => {
  vi.useFakeTimers();
  const r = registry();
  const handle = r.acquire(
    defineRiviniaQuery({
      load: () => of(1),
      retention: { staleTime: 100, gcTime: 1000 },
    }),
    [],
  );
  handle.fetch();
  await Promise.resolve();
  const before = vi.getTimerCount();
  handle.release();
  expect(vi.getTimerCount()).toBe(before + 1);
  r.dispose();
  expect(vi.getTimerCount()).toBe(before);
  expect(r.entryCount()).toBe(0);
  vi.advanceTimersByTime(1000);
  expect(r.entryCount()).toBe(0);
});
