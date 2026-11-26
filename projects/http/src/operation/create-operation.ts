import { computed, DestroyRef, ErrorHandler, inject, signal, untracked } from '@angular/core';
import { isObservable, Subject, takeUntil } from 'rxjs';
import { createExecutionRecord, type ExecutionRecord } from './operation-execution';
import { resolveOperationLimits } from './operation-scheduler';
import type {
  OperationCancellationReason,
  OperationDisplayData,
  OperationExecution,
  OperationOptions,
  OperationResult,
  OperationSummary,
  RiviniaOperation,
} from './operation.types';

interface OwnerState<T> {
  readonly summary: OperationSummary<T> | undefined;
  readonly display: OperationDisplayData<T> | undefined;
  readonly running: number;
  readonly queued: number;
  readonly active: readonly OperationExecution<T>[];
  readonly disposed: boolean;
}

export function createRiviniaOperation<I, T>(
  options: OperationOptions<I, T>,
): RiviniaOperation<I, T> {
  type Record = ExecutionRecord<I, T>;
  const limits = resolveOperationLimits(options);
  let factory: OperationOptions<I, T>['execute'] | undefined = options.execute;
  const destroyRef = options.injector ? options.injector.get(DestroyRef) : inject(DestroyRef);
  const handler = new WeakRef(
    options.injector ? options.injector.get(ErrorHandler) : inject(ErrorHandler),
  );
  let unregister: (() => void) | undefined;
  const running = new Set<Record>();
  const queued = new Set<Record>();
  const ready = new Set<Record>();
  const hooks = new Set<() => void>();
  let summary: OperationSummary<T> | undefined;
  let display: OperationDisplayData<T> | undefined;
  let disposed = destroyRef.destroyed;
  let resetting = false;
  let depth = 0;
  let draining = false;
  let diagnosticPending = false;
  let reporting = false;
  let lastId = 0;
  const snapshot = signal<OwnerState<T>>({
    summary,
    display,
    running: 0,
    queued: 0,
    active: [],
    disposed,
  });

  function publish(): void {
    snapshot.set({
      summary,
      display,
      running: running.size,
      queued: queued.size,
      active: Object.freeze([...running, ...queued].map((record) => record.handle)),
      disposed,
    });
  }

  function reportTeardown(action: () => void): void {
    try {
      untracked(action);
    } catch {
      if (!reporting) diagnosticPending = true;
    }
  }

  function flushReports(): void {
    if (!diagnosticPending || reporting) return;
    diagnosticPending = false;
    reporting = true;
    try {
      untracked(() => handler.deref()?.handleError(new Error('Operation cleanup failed.')));
    } catch {
      /* A failing external diagnostic sink cannot own settlement. */
    } finally {
      reporting = false;
    }
  }

  function transaction<R>(transition: () => R): R {
    depth++;
    try {
      return untracked(transition);
    } finally {
      if (--depth === 0 && !draining) drain();
    }
  }

  function reserve(record: Record): void {
    running.add(record);
    ready.add(record);
    const state = { status: 'running' } as const;
    record.state.set(state);
    if (summary?.id === record.handle.id) summary = { id: record.handle.id, state };
    if (limits.timeoutMs !== undefined)
      record.timer = setTimeout(() => {
        finish(record, { status: 'timed-out' });
      }, limits.timeoutMs);
  }

  function promoteQueued(): void {
    for (const record of queued) {
      if (running.size >= limits.maxConcurrency) break;
      queued.delete(record);
      reserve(record);
    }
  }

  // Detach the whole admission/cancellation snapshot before running any user teardown.
  function detach(record: Record, result: OperationResult<T>): () => void {
    record.terminal = true;
    running.delete(record);
    queued.delete(record);
    ready.delete(record);
    record.state.set(result);
    if (record.handle.id === summary?.id) {
      summary = { id: record.handle.id, state: result };
      display =
        result.status === 'success'
          ? { id: record.handle.id, data: result.data, previous: false }
          : undefined;
    }
    record.settle?.(result);
    if (record.timer !== undefined) clearTimeout(record.timer);
    const { subscription, stop } = record;
    record.timer =
      record.input =
      record.cancel =
      record.settle =
      record.subscription =
      record.stop =
        undefined;
    return () => {
      reportTeardown(() => subscription?.unsubscribe());
      reportTeardown(() => stop?.next());
      stop?.complete();
    };
  }

  function finish(record: Record, result: OperationResult<T>): void {
    // Disposal owns terminal settlement, including emissions from disposal hooks.
    if (record.terminal || disposed) return;
    transaction(() => {
      const cleanup = detach(record, result);
      promoteQueued();
      publish();
      cleanup();
    });
  }

  function begin(record: Record): void {
    const input = record.input;
    const isTerminal = () => record.terminal;
    if (!input || !factory || isTerminal()) return;
    record.started = true;
    record.input = undefined;
    try {
      const source = factory(input.value);
      if (isTerminal()) return;
      if (!isObservable(source))
        throw new TypeError('Operation factory must return an Observable.');
      const stop = new Subject<void>();
      record.stop = stop;
      const subscription = source.pipe(takeUntil(stop)).subscribe({
        next: (data) => {
          finish(record, { status: 'success', data });
        },
        error: (error: unknown) => {
          finish(record, { status: 'error', error });
        },
        complete: () => {
          finish(record, {
            status: 'error',
            error: new Error('Operation completed without a final value.'),
          });
        },
      });
      if (isTerminal())
        reportTeardown(() => {
          subscription.unsubscribe();
        });
      else record.subscription = subscription;
    } catch (error) {
      if (isTerminal()) diagnosticPending = true;
      else finish(record, { status: 'error', error });
    }
  }

  function drain(): void {
    draining = true;
    try {
      for (const record of ready) {
        ready.delete(record);
        untracked(() => {
          begin(record);
        });
      }
    } finally {
      draining = false;
      flushReports();
    }
  }

  function start(input: I): OperationExecution<T> {
    return transaction(() => {
      if (lastId >= Number.MAX_SAFE_INTEGER)
        throw new RangeError('Operation identities exhausted.');
      const record = createExecutionRecord<I, T>(++lastId, input);
      const busy = running.size >= limits.maxConcurrency;
      let rejection: OperationResult<T> | undefined;
      if (disposed) rejection = { status: 'disposed' };
      else if (resetting) rejection = { status: 'cancelled', reason: 'reset' };
      else if (busy && limits.concurrency === 'exhaust') rejection = { status: 'ignored' };
      else if (busy && limits.concurrency !== 'switch' && queued.size >= limits.maxQueued)
        rejection = { status: 'overflow' };
      if (rejection) {
        detach(record, rejection)();
        return record.handle;
      }

      const prior = limits.concurrency === 'switch' ? running.values().next().value : undefined;
      summary = { id: record.handle.id, state: { status: 'queued' } };
      display = limits.retainPreviousData && display ? { ...display, previous: true } : undefined;
      record.cancel = () => {
        finish(record, {
          status: 'cancelled',
          reason: disposed ? 'destroyed' : resetting ? 'reset' : 'cancelled',
        });
      };
      if (busy && !prior) queued.add(record);
      else reserve(record);
      const cleanup = prior && detach(prior, { status: 'cancelled', reason: 'superseded' });
      publish();
      cleanup?.();
      return record.handle;
    });
  }

  function cancelOwned(reason: OperationCancellationReason): void {
    const cleanups = [...running, ...queued].map((record) =>
      detach(record, { status: 'cancelled', reason }),
    );
    publish();
    for (const cleanup of cleanups) cleanup();
  }

  function cancelAll(): void {
    if (!disposed && !resetting)
      transaction(() => {
        cancelOwned('cancelled');
      });
  }

  function reset(): void {
    if (disposed || resetting) return;
    transaction(() => {
      resetting = true;
      try {
        summary = display = undefined;
        cancelOwned('reset');
      } finally {
        resetting = false;
      }
    });
  }

  function onDispose(callback: () => void): () => void {
    if (disposed) {
      transaction(() => {
        reportTeardown(callback);
      });
      return () => undefined;
    }
    const invoke = () => {
      callback();
    };
    hooks.add(invoke);
    return () => {
      hooks.delete(invoke);
    };
  }

  function dispose(): void {
    if (disposed) return;
    transaction(() => {
      disposed = true;
      factory = summary = display = undefined;
      publish();
      for (const callback of [...hooks]) {
        if (hooks.delete(callback)) reportTeardown(callback);
      }
      cancelOwned('destroyed');
      if (unregister) reportTeardown(unregister);
      unregister = undefined;
    });
  }
  if (disposed) factory = undefined;
  else unregister = destroyRef.onDestroy(dispose);
  return {
    summary: computed(() => snapshot().summary),
    displayData: computed(() => snapshot().display),
    hasData: computed(() => snapshot().display !== undefined),
    pendingCount: computed(() => snapshot().running),
    queuedCount: computed(() => snapshot().queued),
    isPending: computed(() => snapshot().active.length > 0),
    active: computed(() => snapshot().active),
    disposed: computed(() => snapshot().disposed),
    start,
    execute: (input) => start(input).result,
    cancelAll,
    reset,
    dispose,
    onDispose,
  };
}
