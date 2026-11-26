import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  effect,
  ErrorHandler,
  inject,
  Injector,
  isSignal,
  PLATFORM_ID,
  untracked,
  type EffectRef,
  type Signal,
} from '@angular/core';
import type { OperationExecution, RiviniaOperation } from '@rivinia/http/operation';
import { isObservable, Subject, takeUntil, type Observable, type Subscription } from 'rxjs';
import { createBindingResources } from './binding-lifecycle';
import type {
  OperationBinding,
  SignalOperationBindingOptions,
  ObservableOperationBindingOptions,
} from './operation-binding.types';

const connectedOperations = new WeakSet();

export function connectRiviniaOperation<I, T>(
  operation: RiviniaOperation<I, T>,
  source: Signal<NoInfer<I>>,
  options?: SignalOperationBindingOptions<NoInfer<I>>,
): OperationBinding;
export function connectRiviniaOperation<I, T>(
  operation: RiviniaOperation<I, T>,
  source: Observable<NoInfer<I>>,
  options?: ObservableOperationBindingOptions<NoInfer<I>>,
): OperationBinding;
export function connectRiviniaOperation<I, T>(
  operation: RiviniaOperation<I, T>,
  source: Signal<I> | Observable<I>,
  options: SignalOperationBindingOptions<I> = {},
): OperationBinding {
  if (!isSignal(source) && !isObservable(source)) throw new TypeError('Invalid binding source.');
  if ('initial' in options && (!isSignal(source) || typeof options.initial !== 'boolean'))
    throw new TypeError('Invalid initial binding option.');
  if (
    'debounceMs' in options &&
    (!Number.isSafeInteger(options.debounceMs) ||
      options.debounceMs < 0 ||
      options.debounceMs > 2147483647)
  )
    throw new RangeError('Invalid debounce duration.');
  if ('equal' in options && typeof options.equal !== 'function')
    throw new TypeError('Invalid binding comparator.');
  const injector = 'injector' in options ? options.injector : inject(Injector);
  const owner = injector.get(DestroyRef);
  if (
    !isPlatformBrowser(injector.get(PLATFORM_ID)) ||
    owner.destroyed ||
    untracked(operation.disposed) ||
    connectedOperations.has(operation)
  )
    throw new Error('Operation binding unavailable.');
  const handler = injector.get(ErrorHandler);
  const { equal, debounceMs = 0, initial = false } = options;
  const resources = createBindingResources();
  const stop = new Subject<void>();
  const ownedExecutions = new Set<OperationExecution<T>>();
  let previous: { value: I } | undefined;
  let pending: { value: I } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let subscription: Subscription | undefined;
  let effectRef: EffectRef | undefined;
  let unregisterOwner: (() => void) | undefined;
  let unregisterOperation: (() => void) | undefined;
  let generation = 0;
  let sampleRevision = 0;
  let submitting = 0;
  let released = false;
  const status = () => untracked(resources.state).status;

  function cleanup(action: () => void): void {
    try {
      untracked(action);
    } catch {
      try {
        untracked(() => {
          handler.handleError(new Error('Operation binding cleanup failed.'));
        });
      } catch {
        /* External diagnostic sink failed. */
      }
    }
  }

  function releaseBinding(): void {
    if (released) return;
    released = true;
    connectedOperations.delete(operation);
    resources.disconnect = undefined;
    if (unregisterOwner) cleanup(unregisterOwner);
    if (unregisterOperation) cleanup(unregisterOperation);
    unregisterOwner = unregisterOperation = undefined;
  }

  function releaseCompleted(): void {
    if (status() === 'completed' && !ownedExecutions.size && !submitting) releaseBinding();
  }

  function isActive(handle: OperationExecution<T>): boolean {
    const state = untracked(handle.state);
    return state.status === 'running' || state.status === 'queued';
  }

  function submitValue(value: I): void {
    const current = generation;
    submitting++;
    try {
      for (const prior of ownedExecutions) if (!isActive(prior)) ownedExecutions.delete(prior);
      const handle = operation.start(value);
      if (current !== generation) {
        handle.cancel();
        return;
      }
      if (!isActive(handle)) return;
      ownedExecutions.add(handle);
      handle.result
        .then(() => {
          ownedExecutions.delete(handle);
          releaseCompleted();
        })
        .catch(failBinding);
    } catch (error) {
      failBinding(error);
    } finally {
      submitting--;
      releaseCompleted();
    }
  }

  function scheduleValue(value: I): void {
    if (debounceMs === 0) {
      submitValue(value);
      return;
    }
    clearTimeout(timer);
    pending = { value };
    timer = setTimeout(() => {
      const sample = pending;
      pending = timer = undefined;
      if (sample && status() === 'connected') submitValue(sample.value);
    }, debounceMs);
  }

  function acceptValue(value: I, skipFirst: boolean): void {
    if (status() !== 'connected') return;
    const revision = ++sampleRevision;
    const first = !previous;
    try {
      if (previous && equal?.(previous.value, value)) return;
      // A comparator is consumer code and can synchronously emit another sample.
      // Do not let the older callback overwrite a newer observation or its timer.
      if (revision !== sampleRevision || status() !== 'connected') return;
      previous = { value };
      if (!(first && skipFirst)) scheduleValue(value);
    } catch (error) {
      failBinding(error);
    }
  }

  function stopInputs(): void {
    clearTimeout(timer);
    timer = pending = previous = undefined;
    cleanup(() => subscription?.unsubscribe());
    cleanup(() => {
      stop.next();
    });
    stop.complete();
    cleanup(() => effectRef?.destroy());
    subscription = effectRef = undefined;
  }

  function completeSource(): void {
    if (status() !== 'connected') return;
    const sample = pending;
    resources.state.set({ status: 'completed' });
    // Hold the slot through teardown and admission of the final debounced sample.
    submitting++;
    try {
      stopInputs();
      if (sample && status() === 'completed') submitValue(sample.value);
    } finally {
      submitting--;
      releaseCompleted();
    }
  }

  function close(): void {
    generation++;
    stopInputs();
    for (const handle of ownedExecutions)
      cleanup(() => {
        handle.cancel();
      });
    ownedExecutions.clear();
    releaseBinding();
  }

  function failBinding(error: unknown): void {
    if (released || status() === 'disconnected' || status() === 'error') return;
    resources.state.set({ status: 'error', error });
    close();
  }
  function disconnect(): void {
    if (status() === 'error' || status() === 'disconnected') return;
    resources.state.set({ status: 'disconnected' });
    close();
  }

  resources.disconnect = disconnect;
  connectedOperations.add(operation);
  try {
    unregisterOwner = owner.onDestroy(disconnect);
    unregisterOperation = operation.onDispose(disconnect);
    if (isSignal(source)) {
      effectRef = effect(
        () => {
          try {
            const sample = source();
            untracked(() => {
              acceptValue(sample, !initial);
            });
          } catch (error) {
            untracked(() => {
              failBinding(error);
            });
          }
        },
        { injector, manualCleanup: true },
      );
    } else {
      const acquired = untracked(() =>
        source.pipe(takeUntil(stop)).subscribe({
          next: (value) => {
            untracked(() => {
              acceptValue(value, false);
            });
          },
          complete: () => {
            untracked(completeSource);
          },
          error: (error: unknown) => {
            untracked(() => {
              failBinding(error);
            });
          },
        }),
      );
      if (!acquired.closed) subscription = acquired;
    }
  } catch (error) {
    disconnect();
    throw error;
  }
  return resources.binding;
}
