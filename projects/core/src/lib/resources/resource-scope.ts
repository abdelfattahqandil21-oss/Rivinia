export interface ResourceHandle {
  readonly disposed: boolean;
  dispose(): void;
}

export interface ResourceScope extends ResourceHandle {
  own(cleanup: () => void): ResourceHandle;
}

/** A retired handle retains neither its cleanup nor the owning scope. */
function createResourceHandle(cleanup: (() => void) | undefined): ResourceHandle {
  return {
    get disposed() {
      return cleanup === undefined;
    },
    dispose() {
      const release = cleanup;
      cleanup = undefined;
      release?.();
    },
  };
}

export function createResourceScope(): ResourceScope {
  let disposed = false;
  const registrations = new Set<ResourceHandle>();

  return {
    get disposed() {
      return disposed;
    },
    own(cleanup) {
      if (disposed) throw new Error('Cannot register a resource on a disposed scope.');
      const handle = createResourceHandle(() => {
        registrations.delete(handle);
        cleanup();
      });
      registrations.add(handle);
      return handle;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const failures: unknown[] = [];
      for (const handle of [...registrations].reverse()) {
        try {
          handle.dispose();
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length > 0) throw new AggregateError(failures, 'Resource scope cleanup failed.');
    },
  };
}
