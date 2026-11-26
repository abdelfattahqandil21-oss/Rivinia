import { signal, type WritableSignal } from '@angular/core';
import type { Subject, Subscription } from 'rxjs';
import type {
  OperationExecution,
  OperationExecutionState,
  OperationResult,
} from './operation.types';

export interface ExecutionRecord<I, T> {
  readonly handle: OperationExecution<T>;
  readonly state: WritableSignal<OperationExecutionState<T>>;
  input: { value: I } | undefined;
  settle: ((result: OperationResult<T>) => void) | undefined;
  cancel: (() => void) | undefined;
  stop: Subject<void> | undefined;
  subscription: Subscription | undefined;
  timer: ReturnType<typeof setTimeout> | undefined;
  terminal: boolean;
  started: boolean;
}

export function createExecutionRecord<I, T>(id: number, input: I): ExecutionRecord<I, T> {
  const state = signal<OperationExecutionState<T>>({ status: 'queued' });
  let settle: ExecutionRecord<I, T>['settle'];
  const result = new Promise<OperationResult<T>>((resolve) => {
    settle = resolve;
  });
  const record: ExecutionRecord<I, T> = {
    handle: { id, state: state.asReadonly(), result, cancel: () => record.cancel?.() },
    state,
    input: { value: input },
    settle,
    cancel: undefined,
    stop: undefined,
    subscription: undefined,
    timer: undefined,
    terminal: false,
    started: false,
  };
  return record;
}
