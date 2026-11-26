import type { Injector, Signal } from '@angular/core';
import type { Observable } from 'rxjs';

export type OperationConcurrency = 'switch' | 'merge' | 'concat' | 'exhaust';
export type OperationCancellationReason = 'cancelled' | 'superseded' | 'reset' | 'destroyed';
export type OperationResult<T> =
  | { readonly status: 'success'; readonly data: T }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'cancelled'; readonly reason: OperationCancellationReason }
  | { readonly status: 'ignored' | 'overflow' | 'timed-out' | 'disposed' };
export type OperationExecutionState<T> =
  { readonly status: 'queued' | 'running' } | OperationResult<T>;
export interface OperationExecution<T> {
  readonly id: number;
  readonly state: Signal<OperationExecutionState<T>>;
  readonly result: Promise<OperationResult<T>>;
  cancel(): void;
}
export interface OperationSummary<T> {
  readonly id: number;
  readonly state: OperationExecutionState<T>;
}
export interface OperationDisplayData<T> {
  readonly id: number;
  readonly data: T;
  readonly previous: boolean;
}
interface OperationBaseOptions<I, T> {
  readonly execute: (input: I) => Observable<T>;
  readonly injector?: Injector;
  readonly timeoutMs?: number;
  readonly retainPreviousData?: boolean;
}
export type OperationOptions<I, T> = OperationBaseOptions<I, T> &
  (
    | {
        readonly concurrency: 'switch' | 'exhaust';
        readonly maxConcurrency?: never;
        readonly maxQueued?: never;
      }
    | {
        readonly concurrency: 'concat';
        readonly maxConcurrency?: never;
        readonly maxQueued?: number;
      }
    | {
        readonly concurrency: 'merge';
        readonly maxConcurrency?: number;
        readonly maxQueued?: number;
      }
  );
export interface RiviniaOperation<I, T> {
  readonly summary: Signal<OperationSummary<T> | undefined>;
  readonly displayData: Signal<OperationDisplayData<T> | undefined>;
  readonly hasData: Signal<boolean>;
  readonly pendingCount: Signal<number>;
  readonly queuedCount: Signal<number>;
  readonly isPending: Signal<boolean>;
  readonly active: Signal<readonly OperationExecution<T>[]>;
  readonly disposed: Signal<boolean>;
  start(input: I): OperationExecution<T>;
  execute(input: I): Promise<OperationResult<T>>;
  cancelAll(): void;
  reset(): void;
  onDispose(callback: () => void): () => void;
  dispose(): void;
}
