import { elementAncestors } from '../platform/coordinate-context';
import { composedContains } from '../platform/composed-dom';
import { createResourceScope } from '../resources/resource-scope';
import type { ResourceHandle } from '../resources/resource-scope';

interface LockState {
  count: number;
  readonly resources: ResourceHandle;
}
const locks = new WeakMap<Document, LockState>();

/** Each acquisition owns one reference; the final release restores inline styles. */
export function acquireScrollLock(document: Document): ResourceHandle {
  const body = document.querySelector('body');
  if (document.defaultView === null || body === null || !body.isConnected)
    throw new Error('Scroll locking requires a live browser document.');
  let state = locks.get(document);
  if (state === undefined) {
    const resources = createResourceScope();
    try {
      for (const element of [document.documentElement, body]) {
        for (const key of ['overflow-x', 'overflow-y']) {
          const previous = element.style.getPropertyValue(key);
          const priority = element.style.getPropertyPriority(key);
          resources.own(() => {
            if (previous === '') element.style.removeProperty(key);
            else element.style.setProperty(key, previous, priority);
          });
          element.style.setProperty(key, 'hidden');
        }
      }
    } catch (error) {
      try {
        resources.dispose();
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Scroll lock setup and cleanup failed.');
      }
      throw error;
    }
    state = { count: 0, resources };
    locks.set(document, state);
  }
  const owned = state;
  owned.count += 1;
  let disposed = false;
  return {
    get disposed() {
      return disposed;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      owned.count -= 1;
      if (owned.count === 0) {
        locks.delete(document);
        owned.resources.dispose();
      }
    },
  };
}

function revealDelta(start: number, end: number, min: number, max: number): number {
  if (start < min && end > max) return 0;
  if (start < min) return start - min;
  if (end > max) return end - max;
  return 0;
}

/** Request nearest-edge reveal in one explicitly owned untransformed scroll container. */
export function revealInScrollContainer(container: HTMLElement, target: Element): void {
  if (
    !container.isConnected ||
    !target.isConnected ||
    container === target ||
    container.ownerDocument !== target.ownerDocument ||
    !composedContains(container, target)
  )
    throw new Error('Reveal requires a connected descendant in the supplied container.');
  const view = container.ownerDocument.defaultView;
  if (view === null) throw new Error('Reveal requires a live browser document.');
  for (const element of [container, ...elementAncestors(container)]) {
    const style = view.getComputedStyle(element);
    for (const property of ['transform', 'translate', 'rotate', 'scale', 'perspective', 'zoom']) {
      const value = style.getPropertyValue(property).trim();
      if (
        value !== '' &&
        !(property === 'zoom' ? ['1', 'normal', '100%'].includes(value) : value === 'none')
      )
        throw new Error('Transformed scroll container requires a domain-specific reveal strategy.');
    }
  }
  const rect = container.getBoundingClientRect();
  const item = target.getBoundingClientRect();
  const x = rect.left + container.clientLeft;
  const y = rect.top + container.clientTop;
  const left = revealDelta(item.left, item.right, x, x + container.clientWidth);
  const top = revealDelta(item.top, item.bottom, y, y + container.clientHeight);
  if (left !== 0 || top !== 0) container.scrollBy({ left, top, behavior: 'instant' });
}
