import type { Injector, Signal } from '@angular/core';
export type OperationBindingState =
  | { readonly status: 'connected' | 'completed' | 'disconnected' }
  | { readonly status: 'error'; readonly error: unknown };
export interface OperationBindingOptions<I> {
  readonly injector?: Injector;
  readonly debounceMs?: number;
  readonly equal?: (previous: I, next: I) => boolean;
}
export interface SignalOperationBindingOptions<I> extends OperationBindingOptions<I> {
  readonly initial?: boolean;
}
export interface ObservableOperationBindingOptions<I> extends OperationBindingOptions<I> {
  readonly initial?: never;
}
export interface OperationBinding {
  readonly state: Signal<OperationBindingState>;
  disconnect(): void;
}
