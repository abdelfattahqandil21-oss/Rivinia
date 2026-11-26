import { describe, expect, it, vi } from 'vitest';
import {
  createResourceScope,
  scheduleAnimationFrame,
  scheduleTimeout,
} from '../../projects/core/src/public-api';
import type { TimeoutScheduler, AnimationFrameScheduler } from '../../projects/core/src/public-api';

function timeoutFixture() {
  let pending: (() => void) | undefined;
  const cancel = vi.fn<(id: number) => void>();
  const clock: TimeoutScheduler = {
    setTimeout(callback) {
      pending = callback;
      return 0;
    },
    clearTimeout: cancel,
  };
  return {
    clock,
    cancel,
    fire: () => {
      pending?.();
    },
  };
}

describe('owned scheduling', () => {
  it('settles once before invoking callback and removes cleanup', () => {
    const scope = createResourceScope();
    const { clock, cancel, fire } = timeoutFixture();
    const callback = vi.fn<() => void>();
    const handle = scheduleTimeout(scope, clock, callback, 0);
    fire();
    fire();
    expect(handle.disposed).toBe(true);
    expect(callback).toHaveBeenCalledTimes(1);
    scope.dispose();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('cancels id zero and suppresses stale callbacks', () => {
    const scope = createResourceScope();
    const { clock, cancel, fire } = timeoutFixture();
    const callback = vi.fn<() => void>();
    const handle = scheduleTimeout(scope, clock, callback, 10);
    handle.dispose();
    scope.dispose();
    fire();
    expect(cancel).toHaveBeenCalledExactlyOnceWith(0);
    expect(callback).not.toHaveBeenCalled();
  });

  it('does not request work on a disposed scope or invalid delay', () => {
    const scope = createResourceScope();
    const request = vi.fn(() => 1);
    const clock: TimeoutScheduler = {
      setTimeout: request,
      clearTimeout: vi.fn<(id: number) => void>(),
    };
    const callback = vi.fn<() => void>();
    expect(() => scheduleTimeout(scope, clock, callback, Number.NaN)).toThrow(RangeError);
    scope.dispose();
    expect(() => scheduleTimeout(scope, clock, callback, 0)).toThrow();
    expect(request).not.toHaveBeenCalled();
  });

  it('rolls back failed scheduling', () => {
    const scope = createResourceScope();
    const cancel = vi.fn<(id: number) => void>();
    const clock: TimeoutScheduler = {
      setTimeout() {
        throw new Error('request failed');
      },
      clearTimeout: cancel,
    };
    expect(() => scheduleTimeout(scope, clock, vi.fn<() => void>(), 0)).toThrow('request failed');
    scope.dispose();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('forwards frame timestamps and suppresses frames after owner disposal', () => {
    const scope = createResourceScope();
    const state: { pending?: (timestamp: number) => void } = {};
    const cancel = vi.fn<(id: number) => void>();
    const scheduler: AnimationFrameScheduler = {
      requestAnimationFrame(callback) {
        state.pending = callback;
        return 4;
      },
      cancelAnimationFrame: cancel,
    };
    const callback = vi.fn<(timestamp: number) => void>();
    scheduleAnimationFrame(scope, scheduler, callback);
    state.pending?.(12.5);
    expect(callback).toHaveBeenCalledExactlyOnceWith(12.5);
    scheduleAnimationFrame(scope, scheduler, callback);
    scope.dispose();
    state.pending?.(18);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledExactlyOnceWith(4);
  });
});
