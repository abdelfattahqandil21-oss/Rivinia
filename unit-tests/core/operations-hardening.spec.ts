import { describe, expect, it } from 'vitest';
import { createLatestOperation, createResourceScope } from '../../projects/core/src/public-api';
import type { OperationHandle } from '../../projects/core/src/public-api';

function deferred(): {
  promise: Promise<string>;
  resolve: (value: string) => void;
  reject: (reason: Error) => void;
} {
  let resolve: (value: string) => void = (): void => {
    throw new Error('Not initialized');
  };
  let reject: (reason: Error) => void = (): void => {
    throw new Error('Not initialized');
  };
  const promise = new Promise<string>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

describe('latest operation hardening', () => {
  it('OPS-H01: accepts only the latest result when transport ignores abort', async () => {
    const owner = createLatestOperation();
    const commits: string[] = [];
    const a = deferred();
    const b = deferred();
    const c = deferred();
    const run = async (handle: OperationHandle, promise: Promise<string>): Promise<void> => {
      try {
        const value = await promise;
        if (handle.finish()) commits.push(value);
      } catch {
        if (handle.finish()) commits.push('error');
      }
    };
    const first = owner.start();
    const pa = run(first, a.promise);
    const second = owner.start();
    const pb = run(second, b.promise);
    const third = owner.start();
    const pc = run(third, c.promise);
    c.resolve('latest');
    b.reject(new Error('stale failure'));
    a.resolve('stale success');
    await Promise.all([pa, pb, pc]);
    expect(commits).toEqual(['latest']);
    expect(first.signal.aborted).toBe(true);
    expect(second.signal.aborted).toBe(true);
    expect(third.signal.aborted).toBe(false);
    expect(third.current).toBe(false);
  });
  it('OPS-H02: owner disposal reentered from abort retires the outer start', () => {
    const owner = createLatestOperation();
    const first = owner.start();
    first.signal.addEventListener('abort', () => {
      owner.dispose();
    });
    const next = owner.start();
    expect(owner.disposed).toBe(true);
    expect(next.current).toBe(false);
    expect(next.signal.aborted).toBe(true);
    expect(next.finish()).toBe(false);
    expect(() => owner.start()).toThrow();
  });
  it('OPS-H03: reentrant cancellation does not grant stale work authority', () => {
    const owner = createLatestOperation();
    const first = owner.start();
    first.signal.addEventListener('abort', () => {
      owner.cancel();
    });
    const next = owner.start();
    expect(next.disposed).toBe(true);
    expect(next.signal.aborted).toBe(true);
    expect(next.finish()).toBe(false);
    expect(owner.disposed).toBe(false);
    expect(owner.start().finish()).toBe(true);
  });
  it('OPS-H04: scope destruction suppresses later success', async () => {
    const scope = createResourceScope();
    const owner = createLatestOperation();
    scope.own(() => {
      owner.dispose();
    });
    const task = deferred();
    const operation = owner.start();
    const outcome = task.promise.then(
      () => operation.finish(),
      () => operation.finish(),
    );
    scope.dispose();
    task.resolve('late');
    expect(await outcome).toBe(false);
    expect(operation.signal.aborted).toBe(true);
    expect(owner.disposed).toBe(true);
  });
  it('OPS-H05: retires 20,000 superseded operations and isolates owners', () => {
    const owner = createLatestOperation();
    const other = createLatestOperation();
    const independent = other.start();
    const handles = Array.from({ length: 20_000 }, () => owner.start());
    const latest = handles.at(-1);
    if (latest === undefined) throw new Error('Missing last operation');
    expect(
      handles
        .slice(0, -1)
        .every((handle) => handle.disposed && handle.signal.aborted && !handle.finish()),
    ).toBe(true);
    expect(latest.finish()).toBe(true);
    owner.dispose();
    expect(latest.signal.aborted).toBe(false);
    expect(independent.current).toBe(true);
    other.cancel();
    expect(independent.signal.aborted).toBe(true);
  });
});
