import { signal } from '@angular/core';
import { createResourceScope, scheduleTimeout } from '@rivinia/core';
import type { ResourceHandle } from '@rivinia/core';
import type {
  ToastAction,
  ToastChanges,
  ToastClock,
  ToastConfig,
  ToastKind,
  ToastPromiseManager,
  ToastOptions,
  ToastPauseReason,
  ToastPromiseMessages,
  ToastSnapshot,
  ToastText,
} from './toast-types';

interface ActionTicket {
  finish: ((failed: boolean) => void) | undefined;
}
interface Entry {
  view: ToastSnapshot;
  readonly key: string | undefined;
  readonly reasons: Set<ToastPauseReason>;
  visible: boolean;
  startedAt: number;
  timer: ResourceHandle | undefined;
  ticket: ActionTicket | undefined;
  operation: ActionTicket | undefined;
}
const kinds: readonly ToastKind[] = ['success', 'error', 'warning', 'info', 'loading', 'neutral'];
function duration(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 2_147_483_647)
    throw new RangeError('Invalid toast duration.');
  return value;
}
function capacity(value: number, minimum: number): number {
  if (!Number.isSafeInteger(value) || value < minimum)
    throw new RangeError('Invalid toast capacity.');
  return value;
}
export function resolveToastText(value: ToastText): string {
  return typeof value === 'string' ? value : value();
}

/** A null clock creates a disabled manager for SSR. No global state or timers. */
export function createToastManager(
  clock: ToastClock | null,
  config: ToastConfig = {},
): ToastPromiseManager {
  const maxVisible = capacity(config.maxVisible ?? 4, 1);
  const maxQueue = capacity(config.maxQueue ?? 32, 0);
  const overflow = config.overflow ?? 'queue';
  if (!['queue', 'reject', 'dismiss-oldest'].includes(overflow))
    throw new RangeError('Invalid toast overflow policy.');
  const baseDuration = duration(config.duration ?? 5000);
  const durations = new Map(
    kinds.map((kind) => [
      kind,
      duration(config.durations?.[kind] ?? (kind === 'loading' ? 0 : baseDuration)),
    ]),
  );
  const active = signal<readonly ToastSnapshot[]>([]);
  const queued = signal<readonly ToastSnapshot[]>([]);
  const entries = new Map<number, Entry>();
  const keys = new Map<string, number>();
  const scope = createResourceScope();
  let nextId = 0;
  let suspended = false;
  let disposed = false;

  function defaultDuration(kind: ToastKind): number {
    const value = durations.get(kind);
    if (value === undefined) throw new RangeError('Invalid toast kind.');
    return value;
  }
  function publish(): void {
    const visible: ToastSnapshot[] = [];
    const waiting: ToastSnapshot[] = [];
    for (const entry of entries.values()) (entry.visible ? visible : waiting).push(entry.view);
    active.set(visible);
    queued.set(waiting);
  }
  function held(entry: Entry): boolean {
    return suspended || entry.reasons.size > 0 || entry.ticket !== undefined;
  }
  function stop(entry: Entry): void {
    if (!entry.timer || clock === null) return;
    entry.timer.dispose();
    entry.timer = undefined;
    entry.view = {
      ...entry.view,
      remaining: Math.max(0, entry.view.remaining - Math.max(0, clock.now() - entry.startedAt)),
    };
  }
  function reconcile(entry: Entry): void {
    const paused = held(entry);
    if (paused) stop(entry);
    if (entry.view.paused !== paused)
      entry.view = { ...entry.view, paused, timerVersion: entry.view.timerVersion + 1 };
    if (clock === null || !entry.visible || paused || entry.timer || entry.view.duration === 0)
      return;
    entry.startedAt = clock.now();
    entry.view = { ...entry.view, timerVersion: entry.view.timerVersion + 1 };
    const id = entry.view.id;
    entry.timer = scheduleTimeout(
      scope,
      clock,
      () => {
        dismiss(id);
      },
      Math.ceil(entry.view.remaining),
    );
  }
  function retireAction(entry: Entry): void {
    if (entry.ticket) entry.ticket.finish = undefined;
    entry.ticket = undefined;
  }
  function retireOperation(entry: Entry): void {
    if (entry.operation) entry.operation.finish = undefined;
    entry.operation = undefined;
  }
  function remove(entry: Entry): void {
    retireOperation(entry);
    stop(entry);
    retireAction(entry);
    entries.delete(entry.view.id);
    if (entry.key !== undefined) keys.delete(entry.key);
  }
  function fill(): void {
    let count = 0;
    for (const entry of entries.values()) if (entry.visible) count++;
    for (const entry of entries.values()) {
      if (count >= maxVisible) break;
      if (!entry.visible) {
        entry.visible = true;
        count++;
        reconcile(entry);
      }
    }
  }
  function dismiss(id: number): boolean {
    const entry = entries.get(id);
    if (!entry) return false;
    remove(entry);
    fill();
    publish();
    return true;
  }
  function dismissAll(): void {
    for (const entry of entries.values()) remove(entry);
    publish();
  }
  function makeView(id: number, options: ToastOptions): ToastSnapshot {
    const kind = options.kind ?? 'info';
    const fallback = defaultDuration(kind);
    const delay = duration(options.duration ?? (options.action === undefined ? fallback : 0));
    return {
      id,
      kind,
      message: options.message,
      title: options.title ?? null,
      duration: delay,
      remaining: delay,
      paused: suspended,
      action: options.action ?? null,
      actionPending: false,
      actionFailed: false,
      closeButton: options.closeButton ?? true,
      progress: options.progress ?? true,
      timerVersion: 0,
      announcementVersion: 0,
      ...(options.appearance === undefined ? {} : { appearance: options.appearance }),
    };
  }
  function show(options: ToastOptions): number | null {
    if (disposed || clock === null) return null;
    const key = options.dedupeKey;
    if (key !== undefined && key.trim() === '') throw new RangeError('Empty toast dedupe key.');
    const existingId = key === undefined ? undefined : keys.get(key);
    const existing = existingId === undefined ? undefined : entries.get(existingId);
    if (existing) {
      const view = makeView(existing.view.id, options);
      stop(existing);
      retireAction(existing);
      retireOperation(existing);
      existing.view = {
        ...view,
        timerVersion: existing.view.timerVersion + 1,
        announcementVersion: (existing.view.announcementVersion ?? 0) + 1,
      };
      reconcile(existing);
      publish();
      return view.id;
    }
    const view = makeView(nextId + 1, options);
    const visible = active().length < maxVisible;
    if (!visible) {
      if (overflow === 'reject' || (overflow === 'queue' && queued().length >= maxQueue))
        return null;
      if (overflow === 'dismiss-oldest') {
        const oldest = [...entries.values()].find((entry) => entry.visible);
        if (oldest) remove(oldest);
      }
    }
    nextId = view.id;
    const entry: Entry = {
      view,
      key,
      reasons: new Set(),
      visible: visible || overflow === 'dismiss-oldest',
      startedAt: 0,
      timer: undefined,
      ticket: undefined,
      operation: undefined,
    };
    entries.set(view.id, entry);
    if (key !== undefined) keys.set(key, view.id);
    reconcile(entry);
    publish();
    return view.id;
  }
  function update(id: number, changes: ToastChanges): boolean {
    const entry = entries.get(id);
    if (!entry) return false;
    const old = entry.view;
    const kind = changes.kind ?? old.kind;
    const fallback = defaultDuration(kind);
    const reset = changes.duration !== undefined || kind !== old.kind;
    const nextAction = changes.action === undefined ? old.action : changes.action;
    const delay = reset
      ? duration(changes.duration ?? (nextAction === null ? fallback : 0))
      : old.duration;
    retireOperation(entry);
    if (reset) stop(entry);
    if (changes.action !== undefined) retireAction(entry);
    entry.view = {
      ...entry.view,
      kind,
      message: changes.message ?? old.message,
      title: changes.title === undefined ? old.title : changes.title,
      duration: delay,
      remaining: reset ? delay : entry.view.remaining,
      action: changes.action === undefined ? old.action : changes.action,
      actionPending: changes.action === undefined && old.actionPending,
      actionFailed: changes.action === undefined && old.actionFailed,
      closeButton: changes.closeButton ?? old.closeButton,
      progress: changes.progress ?? old.progress,
      ...(changes.appearance === undefined ? {} : { appearance: changes.appearance }),
      timerVersion: entry.view.timerVersion + (reset ? 1 : 0),
    };
    reconcile(entry);
    publish();
    return true;
  }
  function changeReason(id: number, reason: ToastPauseReason, pause: boolean): boolean {
    const entry = entries.get(id);
    if (!entry || entry.reasons.has(reason) === pause) return false;
    if (pause) entry.reasons.add(reason);
    else entry.reasons.delete(reason);
    reconcile(entry);
    publish();
    return true;
  }
  function setSuspended(value: boolean): void {
    if (disposed || value === suspended) return;
    suspended = value;
    for (const entry of entries.values()) reconcile(entry);
    publish();
  }
  function runAction(id: number): boolean {
    const entry = entries.get(id);
    const action: ToastAction | null = entry?.view.action ?? null;
    if (!entry || !entry.visible || !action || entry.ticket) return false;
    const ticket: ActionTicket = { finish: undefined };
    entry.ticket = ticket;
    entry.view = { ...entry.view, actionPending: true, actionFailed: false };
    reconcile(entry);
    ticket.finish = (failed) => {
      const current = entries.get(id);
      if (!current || current.ticket !== ticket) return;
      retireAction(current);
      if (!failed && (action.dismissAfterPress ?? true)) dismiss(id);
      else {
        current.view = { ...current.view, actionPending: false, actionFailed: failed };
        reconcile(current);
        publish();
      }
    };
    publish();
    invokeAction(action, ticket);
    return true;
  }
  // A detached ticket avoids retaining the manager through a retired, unresolved promise.
  function promise<T>(operation: Promise<T>, messages: ToastPromiseMessages): Promise<T> {
    const id = show({ kind: 'loading', message: messages.loading, duration: 0 });
    if (id === null) return operation;
    const entry = entries.get(id);
    if (!entry) return operation;
    const ticket: ActionTicket = { finish: undefined };
    entry.operation = ticket;
    ticket.finish = (failed) => {
      if (entries.get(id)?.operation !== ticket) return;
      update(id, {
        kind: failed ? 'error' : 'success',
        message: failed ? messages.error : messages.success,
      });
    };
    return observePromise(operation, ticket);
  }
  function quick(kind: ToastKind, value: ToastText | Omit<ToastOptions, 'kind'>): number | null {
    return show(
      typeof value === 'string' || typeof value === 'function'
        ? { kind, message: value }
        : { ...value, kind },
    );
  }
  return {
    active: active.asReadonly(),
    queued: queued.asReadonly(),
    show,
    promise,
    update,
    dismiss,
    dismissAll,
    success: (value) => quick('success', value),
    error: (value) => quick('error', value),
    warning: (value) => quick('warning', value),
    info: (value) => quick('info', value),
    loading: (value) => quick('loading', value),
    pause: (id, reason = 'manual') => changeReason(id, reason, true),
    resume: (id, reason = 'manual') => changeReason(id, reason, false),
    setSuspended,
    runAction,
    destroy() {
      if (disposed) return;
      disposed = true;
      dismissAll();
      scope.dispose();
    },
  };
}

// Promise handlers retain a detachable ticket, never the manager or retired entry.
function invokeAction(action: ToastAction, ticket: ActionTicket): void {
  try {
    const result = action.onPress();
    if (result === undefined) ticket.finish?.(false);
    else
      result.then(
        () => {
          ticket.finish?.(false);
        },
        () => {
          ticket.finish?.(true);
        },
      );
  } catch {
    ticket.finish?.(true);
  }
}

function observePromise<T>(operation: Promise<T>, ticket: ActionTicket): Promise<T> {
  return operation.then(
    (value) => {
      ticket.finish?.(false);
      return value;
    },
    (error: unknown) => {
      ticket.finish?.(true);
      throw error;
    },
  );
}
