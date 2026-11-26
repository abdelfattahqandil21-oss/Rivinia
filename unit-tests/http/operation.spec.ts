import {
  createEnvironmentInjector,
  EnvironmentInjector,
  ErrorHandler,
  Injector,
  signal,
  computed,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EMPTY, NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createRiviniaOperation,
  type OperationExecution,
  type OperationOptions,
  type RiviniaOperation,
} from '../../projects/http/src/operation/public-api';

afterEach(() => {
  vi.useRealTimers();
  TestBed.resetTestingModule();
});
function create<I, T>(options: OperationOptions<I, T>) {
  return createRiviniaOperation({ ...options, injector: TestBed.inject(Injector) });
}

describe('operation ownership and scheduling', () => {
  it('does no work at construction and starts fresh work on every execute', async () => {
    let subscriptions = 0;
    const execute = vi.fn(
      () =>
        new Observable<number>((subscriber) => {
          subscriber.next(++subscriptions);
        }),
    );
    const op = create({ execute, concurrency: 'switch' });
    expect(execute).not.toHaveBeenCalled();
    expect(subscriptions).toBe(0);
    expect(await op.execute(undefined)).toEqual({ status: 'success', data: 1 });
    expect(await op.execute(undefined)).toEqual({ status: 'success', data: 2 });
  });
  it.each([undefined, null, false, 0, '', { data: [[1]] }])(
    'preserves first value %j and closes the real synchronous subscriber',
    async (value) => {
      let observedClosed = false;
      const op = create({
        concurrency: 'switch',
        execute: () =>
          new Observable<typeof value>((subscriber) => {
            subscriber.next(value);
            observedClosed = subscriber.closed;
            if (!subscriber.closed) subscriber.error(new Error('Unexpected second event'));
          }),
      });
      const result = await op.execute(undefined);
      expect(result.status === 'success' && Object.is(result.data, value)).toBe(true);
      expect(observedClosed).toBe(true);
      expect(op.hasData()).toBe(true);
    },
  );
  it('produces a protocol error on empty completion', async () => {
    expect(
      await create({ execute: () => EMPTY, concurrency: 'exhaust' }).execute(undefined),
    ).toEqual({ status: 'error', error: new Error('Operation completed without a final value.') });
  });
  it.each(['factory', 'observable'])(
    'preserves raw %s error and permits recovery',
    async (kind) => {
      const error = new Error();
      const op = create({
        concurrency: 'exhaust',
        execute: (fail: boolean) => {
          if (!fail) return of(1);
          if (kind === 'factory') throw error;
          return throwError(() => error);
        },
      });
      const result = await op.execute(true);
      expect(result.status === 'error' && result.error).toBe(error);
      expect(await op.execute(false)).toEqual({ status: 'success', data: 1 });
    },
  );
  it('supersedes in-flight work and prevents late writes', async () => {
    const old = new Subject<number>();
    const op = create({
      execute: (id: number) => (id === 1 ? old : of(id)),
      concurrency: 'switch',
    });
    const prior = op.start(1);
    const next = op.start(2);
    expect(await prior.result).toEqual({ status: 'cancelled', reason: 'superseded' });
    expect(old.observed).toBe(false);
    old.next(10);
    expect(op.summary()).toEqual({ id: next.id, state: { status: 'success', data: 2 } });
  });
  it('settles ignored handles without replacing the summary', async () => {
    const op = create({ execute: () => NEVER, concurrency: 'exhaust' });
    const first = op.start(undefined);
    const ignored = op.start(undefined);
    expect(ignored.id).toBe(first.id + 1);
    expect(await ignored.result).toEqual({ status: 'ignored' });
    expect(op.summary()?.id).toBe(first.id);
  });
  it('promotes FIFO and never invokes a cancelled queued factory', async () => {
    const source = new Subject<number>();
    const execute = vi.fn((id: number) => (id === 1 ? source : of(id)));
    const op = create({ execute, concurrency: 'concat' });
    op.start(1);
    const cancelled = op.start(2);
    const third = op.start(3);
    cancelled.cancel();
    cancelled.cancel();
    source.next(1);
    expect(await cancelled.result).toEqual({ status: 'cancelled', reason: 'cancelled' });
    expect(await third.result).toEqual({ status: 'success', data: 3 });
    expect(execute.mock.calls).toEqual([[1], [3]]);
  });
  it('preserves independent merge outcomes and latest accepted display', async () => {
    const source = new Subject<number>();
    const op = create({
      execute: (id: number) => (id === 1 ? source : of(id)),
      concurrency: 'merge',
    });
    const old = op.start(1);
    const next = op.start(2);
    source.next(9);
    expect(await old.result).toEqual({ status: 'success', data: 9 });
    expect(op.displayData()).toEqual({ id: next.id, data: 2, previous: false });
    expect(op.active()).toEqual([]);
  });
  it.each([0, 3])('bounds 100 submissions with queue capacity %i', async (maxQueued) => {
    const op = create({ execute: () => NEVER, concurrency: 'merge', maxConcurrency: 2, maxQueued });
    const handles = Array.from({ length: 100 }, () => op.start(undefined));
    expect([op.pendingCount(), op.queuedCount()]).toEqual([2, maxQueued]);
    expect(op.active()).toEqual(handles.slice(0, 2 + maxQueued));
    expect(op.summary()?.id).toBe(handles[1 + maxQueued]?.id);
    op.cancelAll();
    expect(
      (await Promise.all(handles.map((h) => h.result))).filter((r) => r.status === 'overflow'),
    ).toHaveLength(98 - maxQueued);
  });
  it.each([NaN, Infinity, -1, 1.5, 1025, null])('rejects invalid queue capacity %j', (value) => {
    const config = { concurrency: 'concat', execute: () => NEVER, maxQueued: 0 } as const;
    Object.assign(config, { maxQueued: value });
    expect(() => create(config)).toThrow();
  });
  it.each([
    { concurrency: 'switch', maxQueued: 0 },
    { concurrency: 'concat', maxConcurrency: 1 },
    { concurrency: 'unknown' },
    { concurrency: 'merge', maxConcurrency: 0 },
    { concurrency: 'merge', maxConcurrency: 65 },
    { timeoutMs: 0 },
    { timeoutMs: 2147483648 },
    { timeoutMs: null },
    { retainPreviousData: null },
    { execute: null },
  ])('rejects invalid configuration %j', (invalid) => {
    const options: OperationOptions<void, never> = { execute: () => NEVER, concurrency: 'exhaust' };
    Object.assign(options, invalid);
    expect(() => create(options)).toThrow();
  });
  it('starts deadlines on reservation and excludes queue waiting', async () => {
    vi.useFakeTimers();
    const op = create({ execute: () => NEVER, concurrency: 'concat', timeoutMs: 10 });
    const first = op.start(undefined);
    vi.advanceTimersByTime(6);
    const second = op.start(undefined);
    vi.advanceTimersByTime(4);
    expect(await first.result).toEqual({ status: 'timed-out' });
    vi.advanceTimersByTime(9);
    expect(second.state()).toEqual({ status: 'running' });
    vi.advanceTimersByTime(1);
    expect(await second.result).toEqual({ status: 'timed-out' });
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(['response', 'cancel'])('clears the timer when %s wins the deadline', async (winner) => {
    vi.useFakeTimers();
    const source = new Subject<number>();
    const op = create({ execute: () => source, concurrency: 'switch', timeoutMs: 1 });
    const h = op.start(undefined);
    if (winner === 'response') source.next(3);
    else h.cancel();
    vi.advanceTimersByTime(5);
    expect((await h.result).status).toBe(winner === 'response' ? 'success' : 'cancelled');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('closes the upstream on cancellation before subscribe returns', () => {
    let closed = false;
    const op: RiviniaOperation<void, number> = create({
      concurrency: 'switch',
      execute: () =>
        new Observable((subscriber) => {
          op.cancelAll();
          closed = subscriber.closed;
          subscriber.next(1);
        }),
    });
    expect(op.start(undefined).state()).toEqual({ status: 'cancelled', reason: 'cancelled' });
    expect(closed).toBe(true);
  });
  it('keeps the newest switch reservation through reentrant teardown', () => {
    const seen: number[] = [];
    const op: RiviniaOperation<number, number> = create({
      concurrency: 'switch',
      execute: (id) => {
        seen.push(id);
        return new Observable(() => () => {
          if (id === 1) op.start(3);
        });
      },
    });
    const first = op.start(1);
    const second = op.start(2);
    expect(first.state()).toEqual({ status: 'cancelled', reason: 'superseded' });
    expect(second.state()).toEqual(first.state());
    expect(seen).toEqual([1, 3]);
    expect(op.active().map((h) => h.id)).toEqual([3]);
  });
  it.each(['cancelAll', 'reset', 'dispose'] as const)(
    'applies %s only to its owned snapshot with defined reentry',
    (action) => {
      let reentrant: OperationExecution<number> | undefined;
      const op: RiviniaOperation<number, number> = create({
        concurrency: 'concat',
        execute: (id) =>
          new Observable(() => () => {
            if (id === 1) reentrant = op.start(3);
          }),
      });
      op.start(1);
      op.start(2);
      op[action]();
      const expected =
        action === 'cancelAll'
          ? { status: 'running' }
          : action === 'reset'
            ? { status: 'cancelled', reason: 'reset' }
            : { status: 'disposed' };
      expect(reentrant?.state()).toEqual(expected);
      if (action !== 'cancelAll') expect(op.summary()).toBeUndefined();
    },
  );
  it('prevents subscription after disposal inside the factory', () => {
    const subscribe = vi.fn();
    const op: RiviniaOperation<void, number> = create({
      concurrency: 'switch',
      execute: () => {
        op.dispose();
        return new Observable(subscribe);
      },
    });
    expect(op.start(undefined).state()).toEqual({ status: 'cancelled', reason: 'destroyed' });
    expect(subscribe).not.toHaveBeenCalled();
  });
  it('runs registered hooks once, permits removal and immediately invokes late hooks', () => {
    const op = create({ execute: () => NEVER, concurrency: 'switch' });
    const removed = vi.fn();
    const callback = vi.fn(() => {
      expect(op.disposed()).toBe(true);
      expect(op.start(undefined).state().status).toBe('disposed');
      remove();
    });
    op.onDispose(callback);
    const remove = op.onDispose(removed);
    op.dispose();
    op.dispose();
    remove();
    op.onDispose(removed);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(removed).toHaveBeenCalledTimes(1);
  });
  it('contains teardown and diagnostic sink exceptions without retaining their payload', async () => {
    const handleError = vi.fn(() => {
      throw new Error('sink');
    });
    TestBed.configureTestingModule({
      providers: [{ provide: ErrorHandler, useValue: { handleError } }],
    });
    const op = create({
      concurrency: 'merge',
      execute: () =>
        new Observable(() => () => {
          throw new Error('private');
        }),
    });
    const a = op.start(undefined),
      b = op.start(undefined);
    op.onDispose(() => {
      throw new Error('hook');
    });
    op.dispose();
    expect(await Promise.all([a.result, b.result])).toEqual(
      Array(2).fill({ status: 'cancelled', reason: 'destroyed' }),
    );
    expect(handleError).toHaveBeenCalledExactlyOnceWith(new Error('Operation cleanup failed.'));
  });
  it('destroys an injector-owned operation and rejects an already destroyed injector', () => {
    const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    const options = { execute: () => NEVER, concurrency: 'switch', injector } as const;
    const op = createRiviniaOperation(options);
    const active = op.start(undefined);
    injector.destroy();
    expect(active.state()).toEqual({ status: 'cancelled', reason: 'destroyed' });
    expect(() => createRiviniaOperation(options)).toThrow();
  });
  it('drains synchronously reentrant work iteratively with accurate reserved counts', () => {
    let maximumDepth = 0,
      depth = 0;
    const op: RiviniaOperation<number, number> = create({
      concurrency: 'concat',
      execute: (id) => {
        maximumDepth = Math.max(maximumDepth, ++depth);
        expect([op.pendingCount(), op.queuedCount()]).toEqual([1, 0]);
        if (id < 1500) op.start(id + 1);
        depth--;
        return of(id);
      },
    });
    op.start(1);
    expect(maximumDepth).toBe(1);
    expect(op.summary()?.state).toEqual({ status: 'success', data: 1500 });
    expect(op.isPending()).toBe(false);
  });
  it('retains one explicitly marked previous display, then clears it on error or reset', () => {
    const source = new Subject<number>();
    const op = create({
      concurrency: 'switch',
      retainPreviousData: true,
      execute: (id: number) => (id === 1 ? of(id) : source),
    });
    const first = op.start(1);
    op.start(2);
    expect(op.displayData()).toEqual({ id: first.id, data: 1, previous: true });
    source.error(new Error());
    expect(op.hasData()).toBe(false);
    op.start(1);
    op.reset();
    expect(op.hasData()).toBe(false);
  });
  it('isolates factory and subscription signal reads from the caller', () => {
    const incidental = signal(1);
    let samples = 0;
    const op = create({
      concurrency: 'switch',
      execute: () => {
        incidental();
        return new Observable<number>((subscriber) => {
          subscriber.next(incidental());
        });
      },
    });
    const sample = computed(() => {
      samples++;
      return op.start(undefined).id;
    });
    expect(sample()).toBe(1);
    incidental.set(2);
    expect(sample()).toBe(1);
    expect(samples).toBe(1);
  });
});

it('does not accept source results during disposal hooks', async () => {
  const source = new Subject<number>();
  const execute = vi.fn((input: number) => (input === 1 ? source : of(input)));
  const operation = create({
    concurrency: 'concat',
    execute,
  });

  const running = operation.start(1);
  const queued = operation.start(2);

  operation.onDispose(() => {
    source.next(100);
    queued.cancel();
  });

  operation.dispose();

  expect(await running.result).toEqual({
    status: 'cancelled',
    reason: 'destroyed',
  });
  expect(await queued.result).toEqual({
    status: 'cancelled',
    reason: 'destroyed',
  });

  expect(execute.mock.calls).toEqual([[1]]);
  expect(source.observed).toBe(false);
  expect(operation.pendingCount()).toBe(0);
  expect(operation.queuedCount()).toBe(0);
  expect(operation.summary()).toBeUndefined();
  expect(operation.displayData()).toBeUndefined();
});
