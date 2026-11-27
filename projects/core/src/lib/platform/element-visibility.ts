import { createResourceScope } from '../resources/resource-scope';
import type { ResourceHandle } from '../resources/resource-scope';
import { composedParent } from './composed-dom';

export type ElementVisibilityState = 'pending' | 'visible' | 'not-visible' | 'detached';

export interface ElementVisibilityOptions {
  readonly element: Element;
  readonly onChange: (state: ElementVisibilityState) => void;
  readonly onError: (error: unknown) => void;
}

export interface ElementVisibilityHandle extends ResourceHandle {
  readonly state: ElementVisibilityState;
  requestUpdate(): void;
}

interface VisibilityActions {
  requestUpdate(): void;
  dispose(): void;
}

function createVisibilityHandle() {
  let state: ElementVisibilityState = 'pending';
  let actions: VisibilityActions | undefined;

  const handle: ElementVisibilityHandle = {
    get state() {
      return state;
    },
    get disposed() {
      return actions === undefined;
    },
    requestUpdate() {
      actions?.requestUpdate();
    },
    dispose() {
      actions?.dispose();
    },
  };

  return {
    handle,
    activate(next: VisibilityActions): void {
      actions = next;
    },
    retire(): void {
      actions = undefined;
    },
    setState(next: ElementVisibilityState): void {
      state = next;
    },
  };
}

function physicalParent(node: Node): Node | null {
  if (node.parentNode !== null) return node.parentNode;

  if (node.nodeType === 11 && 'host' in node) {
    return (node as ShadowRoot).host;
  }

  return null;
}

function collectAncestry(element: Element): readonly Node[] {
  const nodes = new Set<Node>();

  for (const parent of [composedParent, physicalParent]) {
    let current: Node | null = element;

    while (current !== null) {
      if (
        current.nodeType === 11 &&
        'host' in current &&
        (current as ShadowRoot).mode === 'closed'
      ) {
        throw new Error('Closed shadow-root visibility observation is unsupported.');
      }

      nodes.add(current);
      current = parent(current);
    }
  }

  return [...nodes];
}

function sameAncestry(previous: readonly Node[], current: readonly Node[]): boolean {
  return (
    previous.length === current.length && previous.every((node, index) => node === current[index])
  );
}

function isRenderable(element: Element, view: Window): boolean {
  if (view.getComputedStyle(element).visibility !== 'visible') {
    return false;
  }

  if (element.getClientRects().length === 0) {
    return false;
  }

  return (
    typeof element.checkVisibility !== 'function' ||
    element.checkVisibility({ visibilityProperty: true })
  );
}

/**
 * Positive subnormal threshold: zero alone can miss edge transitions.
 */
const MIN_POSITIVE_FLOAT32_INTERSECTION_RATIO = 2 ** -149;

function hasPositiveIntersection(entry: IntersectionObserverEntry): boolean {
  const { width, height } = entry.intersectionRect;

  return (
    entry.isIntersecting &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  );
}

/**
 * Observe element renderability and native geometric intersection
 * independently of positioning and dismissal policy.
 */
export function observeElementVisibility(
  options: ElementVisibilityOptions,
): ElementVisibilityHandle {
  const { element } = options;
  const document = element.ownerDocument;
  const browser = document.defaultView;

  if (browser === null || !element.isConnected) {
    throw new Error('Visibility observation requires a connected browser element.');
  }

  const view = browser;

  if (
    typeof view.IntersectionObserver !== 'function' ||
    typeof view.MutationObserver !== 'function' ||
    typeof view.requestAnimationFrame !== 'function' ||
    typeof view.cancelAnimationFrame !== 'function'
  ) {
    throw new Error('Required visibility observation APIs are unavailable.');
  }

  const ancestry = collectAncestry(element);
  const scope = createResourceScope();
  const lifetime = createVisibilityHandle();

  let frame: number | undefined;
  let intersection: IntersectionObserver;

  function stop(): void {
    lifetime.retire();
    scope.dispose();
  }

  function fail(error: unknown): void {
    try {
      stop();
    } catch (cleanupError) {
      options.onError(
        new AggregateError([error, cleanupError], 'Visibility observation and cleanup failed.'),
      );
      return;
    }

    options.onError(error);
  }

  function run(action: () => void): void {
    if (scope.disposed) return;

    try {
      action();
    } catch (error) {
      fail(error);
    }
  }

  function publish(state: ElementVisibilityState): void {
    if (scope.disposed || lifetime.handle.state === state) return;

    lifetime.setState(state);

    if (state === 'detached') {
      stop();
    }

    options.onChange(state);
  }

  function validate(): boolean {
    if (!element.isConnected || element.ownerDocument !== document) {
      publish('detached');
      return false;
    }

    if (!sameAncestry(ancestry, collectAncestry(element))) {
      throw new Error('Visibility observation ancestry changed; reconnect required.');
    }

    return true;
  }

  function requestUpdate(): void {
    if (scope.disposed || frame !== undefined) return;

    frame = view.requestAnimationFrame(() => {
      frame = undefined;

      run(() => {
        if (!validate()) return;

        intersection.unobserve(element);
        intersection.takeRecords();
        intersection.observe(element);
      });
    });
  }

  function invalidate(): void {
    run(() => {
      if (validate()) requestUpdate();
    });
  }

  function listen(target: EventTarget, event: string): void {
    target.addEventListener(event, invalidate, {
      passive: true,
    });

    scope.own(() => {
      target.removeEventListener(event, invalidate);
    });
  }

  lifetime.activate({
    requestUpdate: invalidate,
    dispose: stop,
  });

  try {
    scope.own(() => {
      if (frame !== undefined) {
        view.cancelAnimationFrame(frame);
        frame = undefined;
      }
    });

    intersection = new view.IntersectionObserver(
      (entries) => {
        run(() => {
          if (!validate() || frame !== undefined) return;

          let entry: IntersectionObserverEntry | undefined;

          for (let index = entries.length - 1; index >= 0; index--) {
            const candidate = entries[index];

            if (candidate?.target === element) {
              entry = candidate;
              break;
            }
          }

          if (entry === undefined) return;

          publish(
            isRenderable(element, view) && hasPositiveIntersection(entry)
              ? 'visible'
              : 'not-visible',
          );
        });
      },
      { threshold: [MIN_POSITIVE_FLOAT32_INTERSECTION_RATIO] },
    );

    scope.own(() => {
      intersection.disconnect();
    });

    const mutation = new view.MutationObserver(invalidate);

    scope.own(() => {
      mutation.disconnect();
    });

    for (const node of ancestry) {
      if (node.nodeType === 1) {
        mutation.observe(node, {
          childList: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'hidden', 'dir', 'slot', 'name'],
        });

        listen(node, 'scroll');

        if ((node as Element).localName === 'slot') {
          listen(node, 'slotchange');
        }
      } else {
        mutation.observe(node, { childList: true });
      }
    }

    if (typeof view.ResizeObserver === 'function') {
      const resize = new view.ResizeObserver(invalidate);

      scope.own(() => {
        resize.disconnect();
      });

      for (const node of ancestry) {
        if (node.nodeType === 1) {
          resize.observe(node as Element);
        }
      }
    }

    listen(view, 'scroll');
    listen(view, 'resize');

    intersection.observe(element);

    return lifetime.handle;
  } catch (error) {
    try {
      stop();
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'Visibility observation setup and cleanup failed.',
      );
    }

    throw error;
  }
}
