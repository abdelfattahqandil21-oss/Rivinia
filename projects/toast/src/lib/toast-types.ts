import type { Signal } from '@angular/core';
import type { TimeoutScheduler } from '@rivinia/core';

export type ToastKind = 'success' | 'error' | 'warning' | 'info' | 'loading' | 'neutral';
export type ToastAppearance = 'default' | 'soft' | 'solid' | 'outline';
export type ToastLayout = 'list' | 'stack';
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
  /** Overrides the viewport appearance for this notification. */
  readonly appearance?: ToastAppearance;
}
export interface ToastChanges {
  readonly message?: ToastText;
  readonly title?: ToastText | null;
  readonly kind?: ToastKind;
  readonly duration?: number;
  readonly action?: ToastAction | null;
  readonly closeButton?: boolean;
  readonly progress?: boolean;
  /** Overrides the viewport appearance for this notification. */
  readonly appearance?: ToastAppearance | null;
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
  readonly appearance?: ToastAppearance | null;
  /** Changes on an explicit deduplicated show, not on timer transitions. */
  readonly announcementVersion?: number;
}
/** Text for the three stages of a consumer-owned asynchronous operation. */
export interface ToastPromiseMessages {
  readonly loading: ToastText;
  readonly success: ToastText;
  readonly error: ToastText;
}
export interface ToastManager {
  readonly active: Signal<readonly ToastSnapshot[]>;
  readonly queued: Signal<readonly ToastSnapshot[]>;
  /** Accepts a toast or returns null when disabled or capacity is exhausted. */
  show: (options: ToastOptions) => number | null;
  success: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  error: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  warning: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  info: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  loading: (value: ToastText | Omit<ToastOptions, 'kind'>) => number | null;
  /** Updates an existing item. Returns false for retired identities. */
  update: (id: number, changes: ToastChanges) => boolean;
  dismiss: (id: number) => boolean;
  dismissAll: () => void;
  pause: (id: number, reason?: ToastPauseReason) => boolean;
  resume: (id: number, reason?: ToastPauseReason) => boolean;
  setSuspended: (suspended: boolean) => void;
  runAction: (id: number) => boolean;
  destroy: () => void;
}

/** Manager returned by the factory and Angular service. Custom viewports may use the base contract. */
export interface ToastPromiseManager extends ToastManager {
  /** Observes an existing promise; preserves its result or rejection. No network ownership. */
  promise: <T>(operation: Promise<T>, messages: ToastPromiseMessages) => Promise<T>;
}
