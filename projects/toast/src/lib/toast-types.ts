import type { Signal } from '@angular/core';
import type { TimeoutScheduler } from '@rivinia/core';

export type ToastKind = 'success' | 'error' | 'warning' | 'info' | 'loading';
export type ToastText = string | Signal<string>;
export type ToastOverflow = 'queue' | 'dismiss-oldest' | 'reject';
export type ToastPauseReason = 'hover' | 'focus' | 'manual';
export type ToastPosition =
  'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';
export interface ToastClock extends TimeoutScheduler {
  now(): number;
}
export interface ToastAction {
  readonly label: ToastText;
  readonly onPress: () => void | Promise<void>;
  readonly dismissAfterPress?: boolean;
}
export interface ToastOptions {
  readonly message: ToastText;
  readonly title?: ToastText;
  readonly kind?: ToastKind;
  readonly duration?: number;
  readonly action?: ToastAction;
  readonly dedupeKey?: string;
  readonly closeButton?: boolean;
  readonly progress?: boolean;
}
export interface ToastChanges {
  readonly message?: ToastText;
  readonly title?: ToastText | null;
  readonly kind?: ToastKind;
  readonly duration?: number;
  readonly action?: ToastAction | null;
  readonly closeButton?: boolean;
  readonly progress?: boolean;
}
export interface ToastConfig {
  readonly duration?: number;
  readonly durations?: Partial<Record<ToastKind, number>>;
  readonly maxVisible?: number;
  readonly maxQueue?: number;
  readonly overflow?: ToastOverflow;
}
export interface ToastSnapshot {
  readonly id: number;
  readonly kind: ToastKind;
  readonly message: ToastText;
  readonly title: ToastText | null;
  readonly duration: number;
  readonly remaining: number;
  readonly paused: boolean;
  readonly action: ToastAction | null;
  readonly actionPending: boolean;
  readonly actionFailed: boolean;
  readonly closeButton: boolean;
  readonly progress: boolean;
  readonly timerVersion: number;
}
export interface ToastManager {
  readonly active: Signal<readonly ToastSnapshot[]>;
  readonly queued: Signal<readonly ToastSnapshot[]>;
  show: (options: ToastOptions) => number | null;
  success: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  error: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  warning: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  info: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  loading: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  update: (id: number, changes: ToastChanges) => boolean;
  dismiss: (id: number) => boolean;
  dismissAll: () => void;
  pause: (id: number, reason?: ToastPauseReason) => boolean;
  resume: (id: number, reason?: ToastPauseReason) => boolean;
  setSuspended: (suspended: boolean) => void;
  runAction: (id: number) => boolean;
  destroy: () => void;
}
