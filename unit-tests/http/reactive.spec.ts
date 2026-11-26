import {
  createEnvironmentInjector,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EMPTY, NEVER, Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, expect, it, vi } from 'vitest';
import { createRiviniaOperation } from '../../projects/http/src/operation/public-api';
import { connectRiviniaOperation } from '../../projects/http/src/reactive/public-api';

afterEach(() => {
  vi.useRealTimers();
  TestBed.resetTestingModule();
});
function setup(
  execute: (value: number) => Observable<number> = (value) => of(value),
  concurrency: 'merge' | 'switch' = 'merge',
) {
  const injector = TestBed.inject(Injector);
  const op = createRiviniaOperation({ injector, concurrency, execute });
  return { op, injector };
}
it('skips the coalesced first effect sample and accepts the next distinct sample', () => {
  const execute = vi.fn((value: number) => of(value));
  const { op, injector } = setup(execute);
  const source = signal(1);
  const equal = vi.fn((a: number, b: number) => a % 2 === b % 2);
  connectRiviniaOperation(op, source, { injector, equal });
  source.set(2);
  TestBed.tick();
  source.set(4);
  TestBed.tick();
  expect(equal).toHaveBeenCalledWith(2, 4);
  expect(execute).not.toHaveBeenCalled();
  source.set(5);
  TestBed.tick();
  expect(execute.mock.calls).toEqual([[5]]);
});
it('opts in to the first sample and isolates comparator, factory and subscription reads', () => {
  const source = signal(1),
    incidental = signal('a');
  const execute = vi.fn((v: number) => {
    incidental();
    return new Observable<number>((s) => {
      incidental();
      s.next(v);
    });
  });
  const { op, injector } = setup(execute);
  const binding = connectRiviniaOperation(op, source, {
    injector,
    initial: true,
    equal: (a, b) => {
      incidental();
      return a === b;
    },
  });
  TestBed.tick();
  source.set(2);
  TestBed.tick();
  incidental.set('b');
  TestBed.tick();
  expect(execute.mock.calls).toEqual([[1], [2]]);
  binding.disconnect();
  source.set(3);
  TestBed.tick();
  expect(execute).toHaveBeenCalledTimes(2);
});
it('consumes synchronous Observable emissions, including repeats, without an initial flag', () => {
  const execute = vi.fn((value: number) => of(value));
  const { op, injector } = setup(execute);
  const binding = connectRiviniaOperation(op, of(1, 1, 2), { injector });
  expect(binding.state().status).toBe('completed');
  expect(execute.mock.calls).toEqual([[1], [1], [2]]);
  const options = { injector };
  Object.assign(options, { initial: false });
  expect(() => connectRiviniaOperation(op, EMPTY, options)).toThrow();
});

it('restarts debounce only for accepted distinct samples and flushes exactly once on completion', () => {
  vi.useFakeTimers();
  const execute = vi.fn((value: number) => of(value));
  const { op, injector } = setup(execute);
  const source = new Subject<number>();
  const binding = connectRiviniaOperation(op, source, {
    injector,
    equal: Object.is,
    debounceMs: 10,
  });
  source.next(1);
  vi.advanceTimersByTime(5);
  source.next(1);
  vi.advanceTimersByTime(5);
  source.next(2);
  source.next(3);
  source.complete();
  vi.advanceTimersByTime(20);
  expect(execute.mock.calls).toEqual([[1], [3]]);
  expect(binding.state().status).toBe('completed');
  expect(vi.getTimerCount()).toBe(0);
});
it.each(['source', 'comparator'])(
  'preserves the %s failure and cancels only owned handles',
  (kind) => {
    const reason = new Error();
    const { op, injector } = setup(() => NEVER);
    const manual = op.start(0),
      source = new Subject<number>();
    const binding = connectRiviniaOperation(op, source, {
      injector,
      equal: () => {
        throw reason;
      },
    });
    source.next(1);
    if (kind === 'source') source.error(reason);
    else source.next(2);
    expect(binding.state()).toEqual({ status: 'error', error: reason });
    expect(source.observed).toBe(false);
    expect(op.active()).toEqual([manual]);
    binding.disconnect();
    expect(binding.state().status).toBe('error');
    expect(() => connectRiviniaOperation(op, EMPTY, { injector })).not.toThrow();
  },
);
it('does not overwrite a newer reentrant sample with an older comparator result', () => {
  const execute = vi.fn((value: number) => of(value));
  const { op, injector } = setup(execute, 'switch');
  const source = new Subject<number>();
  connectRiviniaOperation(op, source, {
    injector,
    equal: (previous, next) => {
      if (next === 2) source.next(3);
      return previous === next;
    },
  });
  source.next(1);
  source.next(2);
  expect(execute.mock.calls).toEqual([[1], [3]]);
  expect(op.displayData()?.data).toBe(3);
});
it('does not replace a newer reentrant debounced sample', () => {
  vi.useFakeTimers();
  const execute = vi.fn((value: number) => of(value));
  const { op, injector } = setup(execute, 'switch');
  const source = new Subject<number>();
  connectRiviniaOperation(op, source, {
    injector,
    debounceMs: 10,
    equal: (previous, next) => {
      if (next === 2) source.next(3);
      return previous === next;
    },
  });
  source.next(1);
  source.next(2);
  vi.advanceTimersByTime(10);
  expect(execute.mock.calls).toEqual([[3]]);
});
it('continues accepting source values after an operation failure', () => {
  const { op, injector } = setup((v) => (v === 1 ? throwError(() => new Error()) : of(v)));
  const source = new Subject<number>();
  const binding = connectRiviniaOperation(op, source, { injector });
  source.next(1);
  expect(op.summary()?.state.status).toBe('error');
  source.next(2);
  expect(op.summary()?.state).toEqual({ status: 'success', data: 2 });
  expect(binding.state().status).toBe('connected');
});
it('keeps completed binding ownership until admitted work finishes', async () => {
  const pending = new Subject<number>();
  const { op, injector } = setup(() => pending);
  const binding = connectRiviniaOperation(op, of(1), { injector });
  expect(binding.state().status).toBe('completed');
  expect(() => connectRiviniaOperation(op, EMPTY, { injector })).toThrow();
  pending.next(7);
  await Promise.resolve();
  const replacement = connectRiviniaOperation(op, NEVER, { injector });
  binding.disconnect();
  expect(replacement.state().status).toBe('connected');
});
it('explicit disconnect cancels completed-source work and preserves unrelated manual work', () => {
  const { op, injector } = setup(() => NEVER);
  const manual = op.start(0);
  const binding = connectRiviniaOperation(op, of(1), { injector });
  binding.disconnect();
  binding.disconnect();
  expect(op.active()).toEqual([manual]);
});
it('applies the operation switch strategy across manual and bound submissions', () => {
  const { op, injector } = setup(() => NEVER, 'switch');
  const first = op.start(1);
  const binding = connectRiviniaOperation(op, of(2), { injector });
  expect(first.state()).toEqual({ status: 'cancelled', reason: 'superseded' });
  const manual = op.start(3);
  binding.disconnect();
  expect(op.active()).toEqual([manual]);
});
it('cancels the returned handle after a reentrant disconnect inside start', () => {
  const { op, injector } = setup(() => {
    binding.disconnect();
    return NEVER;
  });
  const source = new Subject<number>();
  const binding = connectRiviniaOperation(op, source, { injector });
  source.next(1);
  expect(binding.state().status).toBe('disconnected');
  expect(op.active()).toEqual([]);
});
it('closes the actual synchronous source when its owner is disposed before subscribe returns', () => {
  const owner = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
  let closed = false;
  const { op } = setup(() => {
    owner.destroy();
    return NEVER;
  });
  const source = new Observable<number>((subscriber) => {
    subscriber.next(1);
    closed = subscriber.closed;
  });
  const binding = connectRiviniaOperation(op, source, { injector: owner.get(Injector) });
  expect(closed).toBe(true);
  expect(op.isPending()).toBe(false);
  expect(binding.state().status).toBe('disconnected');
});
it.each(['operation', 'binding'])('disposes timer and subscription when %s owner ends', (owner) => {
  vi.useFakeTimers();
  const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
  const execute = vi.fn((v: number) => of(v));
  const { op } = setup(execute);
  const source = new Subject<number>();
  const binding = connectRiviniaOperation(op, source, {
    injector: injector.get(Injector),
    debounceMs: 10,
  });
  source.next(1);
  if (owner === 'binding') injector.destroy();
  else {
    op.dispose();
    injector.destroy();
  }
  vi.advanceTimersByTime(10);
  expect(execute).not.toHaveBeenCalled();
  expect(source.observed).toBe(false);
  expect(binding.state().status).toBe('disconnected');
});
it('rejects a duplicate binding and allows a new one after disconnect', () => {
  const { op, injector } = setup();
  const binding = connectRiviniaOperation(op, NEVER, { injector });
  expect(() => connectRiviniaOperation(op, of(1), { injector })).toThrow();
  binding.disconnect();
  expect(connectRiviniaOperation(op, EMPTY, { injector }).state().status).toBe('completed');
});
it('rejects server binding before source acquisition', () => {
  TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
  const { op, injector } = setup();
  const subscribe = vi.fn();
  expect(() =>
    connectRiviniaOperation(op, new Observable<number>(subscribe), { injector }),
  ).toThrow();
  expect(subscribe).not.toHaveBeenCalled();
});
it.each([-1, NaN, 1.5, Infinity, 2147483648])(
  'rejects invalid debounce %j before acquisition',
  (debounceMs) => {
    const { op, injector } = setup();
    expect(() => connectRiviniaOperation(op, of(1), { injector, debounceMs })).toThrow();
    expect(connectRiviniaOperation(op, EMPTY, { injector }).state().status).toBe('completed');
  },
);
