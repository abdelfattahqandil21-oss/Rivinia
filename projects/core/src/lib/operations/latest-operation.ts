import type { ResourceHandle } from '../resources/resource-scope';

export interface OperationHandle extends ResourceHandle {
  readonly signal: AbortSignal;
  readonly current: boolean;
  /** Finish without aborting. Returns false for stale or already finished work. */
  finish(): boolean;
}

export interface LatestOperation extends ResourceHandle {
  start(): OperationHandle;
  cancel(): void;
}

/** Supersession is synchronous; abort is cooperative and is not a commit guard on its own. */
export function createLatestOperation(): LatestOperation {
  let disposed = false;
  let active: OperationHandle | undefined;
  return {
    get disposed() {
      return disposed;
    },
    start() {
      if (disposed) throw new Error('Operation owner is disposed.');
      const controller = new AbortController();
      let released = false;
      const handle: OperationHandle = {
        get disposed() {
          return released;
        },
        get current() {
          return !released && active === handle;
        },
        get signal() {
          return controller.signal;
        },
        finish() {
          if (released || active !== handle) return false;
          released = true;
          active = undefined;
          return true;
        },
        dispose() {
          if (released) return;
          released = true;
          if (active === handle) active = undefined;
          controller.abort();
        },
      };
      const previous = active;
      active = handle;
      previous?.dispose();
      return handle;
    },
    cancel() {
      active?.dispose();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active?.dispose();
    },
  };
}
