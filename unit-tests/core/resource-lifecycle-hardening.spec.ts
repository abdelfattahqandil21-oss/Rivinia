import { describe, expect, it, vi } from 'vitest';
import { createResourceScope, scheduleTimeout } from '../../projects/core/src/public-api';
import type { ResourceHandle, TimeoutScheduler } from '../../projects/core/src/public-api';

describe('resource lifecycle hardening', () => {
  it('RES-01: disposes nested scopes in ownership order', () => {
    const parent = createResourceScope();
    const child = createResourceScope();
    const calls: string[] = [];

    parent.own(() => {
      calls.push('parent-first');
    });

    parent.own(() => {
      child.dispose();
    });

    child.own(() => {
      calls.push('child-first');
    });

    child.own(() => {
      calls.push('child-last');
    });

    parent.own(() => {
      calls.push('parent-last');
    });

    parent.dispose();

    expect(calls).toEqual(['parent-last', 'child-last', 'child-first', 'parent-first']);

    expect(parent.disposed).toBe(true);
    expect(child.disposed).toBe(true);

    parent.dispose();
    child.dispose();

    expect(calls).toHaveLength(4);
  });

  it('RES-02: allows cleanup to dispose sibling handles', () => {
    const scope = createResourceScope();
    const calls: string[] = [];

    const first = scope.own(() => {
      calls.push('first');
    });

    const second = scope.own(() => {
      calls.push('second');
    });

    scope.own(() => {
      calls.push('third');
      first.dispose();
      second.dispose();
      scope.dispose();
    });

    scope.dispose();

    expect(calls).toEqual(['third', 'first', 'second']);

    expect(first.disposed).toBe(true);
    expect(second.disposed).toBe(true);
  });

  it('RES-03: preserves all cleanup failures in execution order', () => {
    const scope = createResourceScope();
    const first = new Error('first failure');
    const second = new Error('second failure');
    const successful = vi.fn();

    scope.own(() => {
      throw first;
    });

    scope.own(successful);

    scope.own(() => {
      throw second;
    });

    let failure: unknown;

    try {
      scope.dispose();
    } catch (error) {
      failure = error;
    }

    expect(failure).toBeInstanceOf(AggregateError);
    expect((failure as AggregateError).errors).toEqual([second, first]);

    expect(successful).toHaveBeenCalledTimes(1);
    expect(scope.disposed).toBe(true);

    expect(() => {
      scope.dispose();
    }).not.toThrow();
  });

  it('RES-04: releases 100,000 mixed resources exactly once', () => {
    const scope = createResourceScope();
    const size = 100_000;
    const calls = new Uint8Array(size);
    const handles: ResourceHandle[] = [];

    for (let i = 0; i < size; i++) {
      handles.push(
        scope.own(() => {
          calls[i] = (calls[i] ?? 0) + 1;
        }),
      );
    }

    for (const [i, handle] of handles.entries()) {
      if (i % 3 !== 0) continue;
      handle.dispose();
      handle.dispose();
    }

    scope.dispose();
    scope.dispose();

    expect(calls.every((count) => count === 1)).toBe(true);

    expect(handles.every((handle) => handle.disposed)).toBe(true);
  });
});

describe('scheduling lifecycle hardening', () => {
  it('SCH-01: retires a timer before a throwing callback', () => {
    const scope = createResourceScope();
    let fire: (() => void) | undefined;

    const scheduler = {
      setTimeout(callback) {
        fire = callback;
        return 1;
      },
      clearTimeout: vi.fn(),
    } satisfies TimeoutScheduler;

    const callback = vi.fn(() => {
      throw new Error('callback failure');
    });

    const handle = scheduleTimeout(scope, scheduler, callback, 0);

    expect(() => fire?.()).toThrow('callback failure');
    expect(handle.disposed).toBe(true);
    expect(() => fire?.()).not.toThrow();
    expect(callback).toHaveBeenCalledTimes(1);

    scope.dispose();

    expect(scheduler.clearTimeout).not.toHaveBeenCalled();
  });

  it('SCH-02: cancels work when its owner is disposed during scheduling', () => {
    const scope = createResourceScope();
    const callback = vi.fn();
    let fire: (() => void) | undefined;

    const scheduler = {
      setTimeout(run) {
        fire = run;
        scope.dispose();
        return 7;
      },
      clearTimeout: vi.fn(),
    } satisfies TimeoutScheduler;

    const handle = scheduleTimeout(scope, scheduler, callback, 0);

    expect(handle.disposed).toBe(true);
    expect(scope.disposed).toBe(true);

    expect(scheduler.clearTimeout).toHaveBeenCalledExactlyOnceWith(7);

    fire?.();

    expect(callback).not.toHaveBeenCalled();
  });

  it('SCH-03: suppresses stale work even when cancellation fails', () => {
    const scope = createResourceScope();
    const callback = vi.fn();
    const sibling = vi.fn();
    let fire: (() => void) | undefined;

    const scheduler = {
      setTimeout(run) {
        fire = run;
        return 3;
      },
      clearTimeout: vi.fn(() => {
        throw new Error('cancel failed');
      }),
    } satisfies TimeoutScheduler;

    scope.own(sibling);

    const handle = scheduleTimeout(scope, scheduler, callback, 0);

    expect(() => {
      scope.dispose();
    }).toThrow(AggregateError);

    expect(handle.disposed).toBe(true);
    expect(sibling).toHaveBeenCalledTimes(1);

    fire?.();

    expect(callback).not.toHaveBeenCalled();
    expect(() => {
      scope.dispose();
    }).not.toThrow();
    expect(scheduler.clearTimeout).toHaveBeenCalledTimes(1);
  });

  it('SCH-04: owns timers created by another timer callback', () => {
    const scope = createResourceScope();
    const pending = new Map<number, () => void>();
    let nextId = 0;

    const scheduler = {
      setTimeout(callback) {
        const id = nextId++;
        pending.set(id, callback);
        return id;
      },
      clearTimeout: vi.fn((id: number) => {
        pending.delete(id);
      }),
    } satisfies TimeoutScheduler;

    const childCallback = vi.fn();
    let child: ResourceHandle | undefined;

    const parent = scheduleTimeout(
      scope,
      scheduler,
      () => {
        child = scheduleTimeout(scope, scheduler, childCallback, 10);
      },
      0,
    );

    const fireParent = pending.get(0);
    pending.delete(0);
    fireParent?.();

    expect(parent.disposed).toBe(true);
    expect(child?.disposed).toBe(false);

    const staleChild = pending.get(1);

    scope.dispose();

    expect(child?.disposed).toBe(true);
    expect(pending.size).toBe(0);

    staleChild?.();

    expect(childCallback).not.toHaveBeenCalled();
    expect(scheduler.clearTimeout).toHaveBeenCalledExactlyOnceWith(1);
  });
});
