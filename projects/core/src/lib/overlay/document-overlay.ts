import { composedParent } from '../platform/composed-dom';
import { createResourceScope } from '../resources/resource-scope';
import type { ResourceHandle } from '../resources/resource-scope';
import type { OwnershipId } from '../ownership/ownership-tree';
import { createOverlayCoordinator } from './overlay-coordinator';
import type { OverlayOptions } from './overlay-coordinator';

export type OverlayDismissalRequest =
  | { readonly id: OwnershipId; readonly reason: 'escape'; readonly event: KeyboardEvent }
  | { readonly id: OwnershipId; readonly reason: 'outside'; readonly event: PointerEvent };

export interface DocumentOverlayOptions extends OverlayOptions {
  readonly panel: Element;
  readonly origin?: Element;
  readonly onDismiss: (request: OverlayDismissalRequest) => void;
  readonly onDispose?: () => void;
}

export interface DocumentOverlayHandle extends ResourceHandle {
  readonly id: OwnershipId;
  setInteractionEnabled(enabled: boolean): void;
}

interface Registration {
  readonly panel: Element;
  readonly origin: Element | undefined;
  readonly onDismiss: DocumentOverlayOptions['onDismiss'];
  readonly onDispose: DocumentOverlayOptions['onDispose'];
  readonly retire: () => void;
}

interface PointerGesture {
  readonly target: OwnershipId;
  readonly start: PointerEvent;
}

interface DocumentState {
  register(options: DocumentOverlayOptions): DocumentOverlayHandle;
  remove(id: OwnershipId): void;
  setInteractionEnabled(id: OwnershipId, enabled: boolean): void;
  releaseIfEmpty(): void;
}

const documents = new WeakMap<Document, DocumentState>();
const travelLimit = 10;
const touchTimeLimit = 500;

function isConnectedTo(element: Element, document: Document): boolean {
  return element.isConnected && element.ownerDocument === document;
}

function validateElement(element: Element, document: Document): void {
  if (!isConnectedTo(element, document))
    throw new Error('Overlay element must be connected to its document.');
  for (let node: Node | null = element; node !== null; node = composedParent(node)) {
    if (node.nodeType === 11 && 'mode' in node && node.mode === 'closed') {
      throw new Error('Document overlay event mapping does not support closed shadow roots.');
    }
  }
}

function createHandle(
  state: DocumentState,
  id: OwnershipId,
): {
  readonly handle: DocumentOverlayHandle;
  readonly retire: () => void;
} {
  let owner: DocumentState | undefined = state;
  function requireOwner(): DocumentState {
    if (owner === undefined) throw new Error('Overlay registration is disposed.');
    return owner;
  }
  return {
    handle: {
      id,
      get disposed() {
        return owner === undefined;
      },
      dispose() {
        owner?.remove(id);
      },
      setInteractionEnabled(enabled) {
        requireOwner().setInteractionEnabled(id, enabled);
      },
    },
    retire() {
      owner = undefined;
    },
  };
}

function createDocumentState(document: Document): DocumentState {
  const coordinator = createOverlayCoordinator();
  const listeners = createResourceScope();
  const entries = new Map<OwnershipId, Registration>();
  let gesture: PointerGesture | undefined;

  function releaseIfEmpty(): void {
    if (entries.size !== 0) return;
    gesture = undefined;
    if (documents.get(document) === state) documents.delete(document);
    listeners.dispose();
  }

  function remove(id: OwnershipId): void {
    const removed = coordinator.removeSubtree(id);
    const notifications: (() => void)[] = [];
    for (const identity of removed) {
      const entry = entries.get(identity);
      if (entry === undefined) continue;
      entries.delete(identity);
      entry.retire();
      if (entry.onDispose !== undefined) notifications.push(entry.onDispose);
      if (gesture?.target === identity) gesture = undefined;
    }
    const failures: unknown[] = [];
    try {
      releaseIfEmpty();
    } catch (error) {
      failures.push(error);
    }
    for (const notify of notifications) {
      try {
        notify();
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length > 0) throw new AggregateError(failures, 'Document overlay cleanup failed.');
  }

  function pruneDisconnected(): void {
    for (const [id, entry] of [...entries]) {
      if (!entries.has(id)) continue;
      if (
        !isConnectedTo(entry.panel, document) ||
        (entry.origin !== undefined && !isConnectedTo(entry.origin, document))
      ) {
        remove(id);
      }
    }
  }

  function pathIds(event: Event): readonly OwnershipId[] {
    const ids = new Set<OwnershipId>();
    const ordered = [...entries].reverse();
    for (const node of event.composedPath()) {
      for (const [id, entry] of ordered) {
        if (entry.panel === node) ids.add(id);
      }
      for (const [id, entry] of ordered) {
        if (entry.origin === node) ids.add(id);
      }
    }
    return [...ids];
  }

  function requestDismissal(request: OverlayDismissalRequest): void {
    entries.get(request.id)?.onDismiss(request);
  }

  function keydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat)
      return;
    pruneDisconnected();
    const id = coordinator.resolveDismissal('escape', pathIds(event));
    if (id === null) return;
    event.preventDefault();
    requestDismissal({ id, reason: 'escape', event });
  }

  function pointerdown(event: PointerEvent): void {
    gesture = undefined;
    if (event.defaultPrevented || !event.isPrimary || event.button !== 0) return;
    pruneDisconnected();
    const target = coordinator.resolveDismissal('outside', pathIds(event));
    if (target !== null) gesture = { target, start: event };
  }

  function moved(start: PointerEvent, end: PointerEvent): boolean {
    return Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > travelLimit;
  }

  function pointermove(event: PointerEvent): void {
    if (gesture?.start.pointerId === event.pointerId && moved(gesture.start, event))
      gesture = undefined;
  }

  function pointercancel(event: PointerEvent): void {
    if (gesture?.start.pointerId === event.pointerId) gesture = undefined;
  }

  function pointerup(event: PointerEvent): void {
    const current = gesture;
    gesture = undefined;
    if (
      current === undefined ||
      current.start.pointerId !== event.pointerId ||
      event.button !== 0 ||
      !event.isPrimary
    )
      return;
    if (current.start.defaultPrevented || event.defaultPrevented || moved(current.start, event))
      return;
    if (
      current.start.pointerType === 'touch' &&
      event.timeStamp - current.start.timeStamp > touchTimeLimit
    )
      return;
    pruneDisconnected();
    const target = coordinator.resolveDismissal('outside', pathIds(event));
    if (target !== current.target) return;
    requestDismissal({ id: target, reason: 'outside', event });
  }

  function listen<K extends keyof DocumentEventMap>(
    name: K,
    listener: (event: DocumentEventMap[K]) => void,
    capture: boolean,
  ): void {
    listeners.own(() => {
      document.removeEventListener(name, listener, capture);
    });
    document.addEventListener(name, listener, capture);
  }

  const state: DocumentState = {
    register(options) {
      if ([...entries.values()].some((entry) => entry.panel === options.panel)) {
        throw new Error('Overlay panel already registered.');
      }
      const id = coordinator.register({
        parentId: options.parentId,
        kind: options.kind,
        dismissOnEscape: options.dismissOnEscape,
        dismissOnOutside: options.dismissOnOutside,
      });
      const { handle, retire } = createHandle(state, id);
      entries.set(id, {
        panel: options.panel,
        origin: options.origin,
        onDismiss: options.onDismiss,
        onDispose: options.onDispose,
        retire,
      });
      return handle;
    },
    remove,
    setInteractionEnabled(id, enabled) {
      coordinator.setInteractionEnabled(id, enabled);
    },
    releaseIfEmpty,
  };

  try {
    listen('keydown', keydown, false);
    listen('pointerdown', pointerdown, true);
    listen('pointermove', pointermove, true);
    listen('pointercancel', pointercancel, true);
    listen('pointerup', pointerup, false);
  } catch (error) {
    try {
      listeners.dispose();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Document overlay initialization failed.');
    }
    throw error;
  }
  return state;
}

export function registerDocumentOverlay(options: DocumentOverlayOptions): DocumentOverlayHandle {
  const document = options.panel.ownerDocument;
  if (document.defaultView === null) throw new Error('A browser document is required.');
  validateElement(options.panel, document);
  if (options.origin !== undefined) validateElement(options.origin, document);
  let state = documents.get(document);
  if (state === undefined) {
    state = createDocumentState(document);
    documents.set(document, state);
  }
  try {
    return state.register(options);
  } catch (error) {
    try {
      state.releaseIfEmpty();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Document overlay registration failed.');
    }
    throw error;
  }
}
