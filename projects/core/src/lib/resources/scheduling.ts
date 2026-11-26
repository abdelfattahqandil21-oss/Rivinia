import type { ResourceHandle, ResourceScope } from './resource-scope';

export interface TimeoutScheduler {
  setTimeout(callback: () => void, delayMs: number): number;
  clearTimeout(id: number): void;
}

export interface AnimationFrameScheduler {
  requestAnimationFrame(callback: (timestamp: number) => void): number;
  cancelAnimationFrame(id: number): void;
}

function scheduleOwned<T>(
  scope: ResourceScope,
  request: (run: (value: T) => void) => number,
  cancel: (id: number) => void,
  callback: (value: T) => void,
): ResourceHandle {
  let pendingId: number | undefined;
  const handle = scope.own(() => {
    if (pendingId === undefined) return;
    const id = pendingId;
    pendingId = undefined;
    cancel(id);
  });

  try {
    const id = request((value) => {
      if (handle.disposed || scope.disposed) return;
      pendingId = undefined;
      handle.dispose();
      callback(value);
    });
    if (handle.disposed) cancel(id);
    else pendingId = id;
  } catch (error) {
    handle.dispose();
    throw error;
  }

  return handle;
}

export function scheduleTimeout(
  scope: ResourceScope,
  scheduler: TimeoutScheduler,
  callback: () => void,
  delayMs: number,
): ResourceHandle {
  if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > 2_147_483_647) {
    throw new RangeError('Invalid timeout delay.');
  }
  return scheduleOwned<undefined>(
    scope,
    (run) =>
      scheduler.setTimeout(() => {
        run(undefined);
      }, delayMs),
    (id) => {
      scheduler.clearTimeout(id);
    },
    callback,
  );
}

export function scheduleAnimationFrame(
  scope: ResourceScope,
  scheduler: AnimationFrameScheduler,
  callback: (timestamp: number) => void,
): ResourceHandle {
  return scheduleOwned(
    scope,
    (run: (timestamp: number) => void) => scheduler.requestAnimationFrame(run),
    (id) => {
      scheduler.cancelAnimationFrame(id);
    },
    callback,
  );
}
