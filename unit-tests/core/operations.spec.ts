import { describe, expect, it } from 'vitest';
import { createLatestOperation, createResourceScope } from '../../projects/core/src/public-api';
import type { OperationHandle } from '../../projects/core/src/public-api';

describe('latest operation', () => {
  it('invalidates and aborts the previous handle before accepting a finish', () => {
    const owner = createLatestOperation();
    const first = owner.start();
    const second = owner.start();
    expect(first.signal.aborted).toBe(true);
    expect(first.current).toBe(false);
    expect(first.finish()).toBe(false);
    expect(second.current).toBe(true);
    expect(second.finish()).toBe(true);
    expect(second.finish()).toBe(false);
    expect(second.signal.aborted).toBe(false);
  });
  it('supports cancellation, reuse and resource lifetime ownership', () => {
    const scope = createResourceScope();
    const owner = createLatestOperation();
    scope.own(() => {
      owner.dispose();
    });
    const first = owner.start();
    owner.cancel();
    expect(first.signal.aborted).toBe(true);
    const second = owner.start();
    scope.dispose();
    expect(second.signal.aborted).toBe(true);
    expect(() => owner.start()).toThrow();
  });
  it('preserves the latest owner during synchronous abort reentrancy', () => {
    const owner = createLatestOperation();
    const first = owner.start();
    const reentrant: OperationHandle[] = [];
    first.signal.addEventListener('abort', () => {
      reentrant.push(owner.start());
    });
    const second = owner.start();
    expect(second.current).toBe(false);
    expect(second.signal.aborted).toBe(true);
    expect(reentrant[0]?.current).toBe(true);
    owner.dispose();
  });
});
