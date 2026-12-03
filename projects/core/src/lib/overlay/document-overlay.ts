import { composedContains, composedParent } from '../platform/composed-dom';
import { createResourceScope } from '../resources/resource-scope';
import type { ResourceHandle } from '../resources/resource-scope';
import type { OwnershipId } from '../ownership/ownership-tree';
import { createOverlayCoordinator } from './overlay-coordinator';
import type { OverlayOptions } from './overlay-coordinator';

export type OverlayDismissalRequest =
  | { readonly id: OwnershipId; readonly reason: 'escape'; readonly event: KeyboardEvent }
  | { readonly id: OwnershipId; readonly reason: 'outside'; readonly event: PointerEvent }
  | { readonly id: OwnershipId; readonly reason: 'native-cancel'; readonly event: Event };

export interface DocumentOverlayOptions extends OverlayOptions {
  readonly panel: Element;
  readonly origin?: Element;
  /** Disable physical-ancestry inference for an explicitly independent interactive root. */
  readonly inferParent?: boolean;
  readonly nativeDialog?: true;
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
  readonly nativeListeners: ResourceHandle | undefined;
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
  activeNativeModal(): HTMLDialogElement | null;
}

const documents = new WeakMap<Document, DocumentState>();
const modalChangeEvent = 'rivinia:active-native-modal-change';

/** Observe the actual registered native modal, not merely its visual z-index.
 * Delivery is synchronous on registration/retirement so presentation outlets can
 * leave a closing dialog before its DOM is removed. No Angular dependency.
 */
export function observeActiveNativeModal(
  document: Document,
  listener: (dialog: HTMLDialogElement | null) => void,
): ResourceHandle {
  const scope = createResourceScope();
  let previous: HTMLDialogElement | null | undefined;
  const update = (): void => {
    const next = documents.get(document)?.activeNativeModal() ?? null;
    if (next === previous) return;
    previous = next;
    listener(next);
  };
  document.addEventListener(modalChangeEvent, update);
  scope.own(() => {
    document.removeEventListener(modalChangeEvent, update);
  });
  try {
    update();
  } catch (error) {
    scope.dispose();
    throw error;
  }
  return scope;
}
const travelLimit = 10;
const touchTimeLimit = 500;

function isConnectedTo(element: Element, document: Document): boolean {
  return element.isConnected && element.ownerDocument === document;
}

function isShadowRoot(node: Node): node is ShadowRoot {
  return node.nodeType === 11 && 'host' in node && 'mode' in node;
}

function shadowRoots(element: Element): readonly ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  let node: Node = element;
  for (;;) {
    const root = node.getRootNode();
    if (!isShadowRoot(root)) break;
    roots.push(root);
    node = root.host;
  }
  return roots;
}

function validateElement(element: Element, document: Document): void {
  if (!isConnectedTo(element, document))
    throw new Error('Overlay element must be connected to its document.');
  if (shadowRoots(element).some((root) => root.mode === 'closed')) {
    throw new Error('Document overlay event mapping does not support closed shadow roots.');
  }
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
  const view = document.defaultView;
  if (view === null) throw new Error('A browser document is required.');
  const Observer = view.MutationObserver;
  const DocumentEvent = view.Event;
  const rootObservers = new Map<ShadowRoot, MutationObserver>();
  const documentObserver = new Observer(onMutation);

  function refreshShadowObservers(): void {
    const needed = new Set<ShadowRoot>();
    for (const entry of entries.values()) {
      for (const element of [entry.panel, entry.origin]) {
        if (element === undefined) continue;
        for (const root of shadowRoots(element)) {
          if (root.mode === 'open') needed.add(root);
        }
      }
    }
    for (const [root, observer] of rootObservers) {
      if (needed.has(root)) continue;
      // Disconnect discards queued records; preserve the detach check if needed.
      if (observer.takeRecords().length > 0) queueMicrotask(onMutation);
      observer.disconnect();
      rootObservers.delete(root);
    }
    for (const root of needed) {
      if (rootObservers.has(root)) continue;
      const observer = new Observer(onMutation);
      observer.observe(root, { childList: true, subtree: true });
      rootObservers.set(root, observer);
    }
  }

  function onMutation(): void {
    try {
      pruneDisconnected();
    } finally {
      refreshShadowObservers();
    }
  }

  function releaseIfEmpty(): void {
    if (entries.size !== 0) return;
    gesture = undefined;
    if (documents.get(document) === state) documents.delete(document);
    listeners.dispose();
  }

  function remove(id: OwnershipId): void {
    const removed = coordinator.removeSubtree(id);
    const notifications: (() => void)[] = [];
    const nativeScopes: ResourceHandle[] = [];
    for (const identity of removed) {
      const entry = entries.get(identity);
      if (entry === undefined) continue;
      entries.delete(identity);
      entry.retire();
      if (entry.nativeListeners !== undefined) nativeScopes.push(entry.nativeListeners);
      if (entry.onDispose !== undefined) notifications.push(entry.onDispose);
      if (gesture?.target === identity) gesture = undefined;
    }
    const failures: unknown[] = [];
    for (const scope of nativeScopes) {
      try {
        scope.dispose();
      } catch (error) {
        failures.push(error);
      }
    }
    try {
      refreshShadowObservers();
      releaseIfEmpty();
    } catch (error) {
      failures.push(error);
    }
    // Notify after registrations are retired, but before domain callbacks can destroy views.
    if (nativeScopes.length > 0) document.dispatchEvent(new DocumentEvent(modalChangeEvent));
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
    const failures: unknown[] = [];
    for (const [id, entry] of [...entries]) {
      if (!entries.has(id)) continue;
      if (
        !isConnectedTo(entry.panel, document) ||
        shadowRoots(entry.panel).some((root) => root.mode === 'closed') ||
        (entry.origin !== undefined &&
          (!isConnectedTo(entry.origin, document) ||
            shadowRoots(entry.origin).some((root) => root.mode === 'closed')))
      ) {
        try {
          remove(id);
        } catch (error) {
          failures.push(error);
        }
      }
    }
    if (failures.length > 0) throw new AggregateError(failures, 'Detached overlay cleanup failed.');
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

  function nativeCancel(id: OwnershipId, event: Event): void {
    const previouslyPrevented = event.defaultPrevented;
    event.preventDefault();
    if (previouslyPrevented || !event.cancelable || !entries.has(id)) return;
    pruneDisconnected();
    const activeModal = [...entries.keys()]
      .reverse()
      .find((identity) => coordinator.find(identity)?.kind === 'modal');
    if (activeModal !== id) return;
    const target = coordinator.resolveDismissal('escape', []);
    if (target !== null) requestDismissal({ id: target, reason: 'native-cancel', event });
  }

  function bindNativeDialog(dialog: HTMLDialogElement, id: OwnershipId): ResourceHandle {
    const scope = createResourceScope();
    const cancel = (event: Event): void => {
      nativeCancel(id, event);
    };
    const close = (): void => {
      // A queued close event must not retire a dialog that has reopened.
      if (!dialog.open) remove(id);
    };
    try {
      scope.own(() => {
        dialog.removeEventListener('cancel', cancel);
      });
      dialog.addEventListener('cancel', cancel);
      scope.own(() => {
        dialog.removeEventListener('close', close);
      });
      dialog.addEventListener('close', close);
    } catch (error) {
      try {
        scope.dispose();
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Native dialog listener setup failed.');
      }
      throw error;
    }
    return scope;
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
    activeNativeModal() {
      for (const entry of [...entries.values()].reverse()) {
        const panel = entry.panel;
        if (
          entry.nativeListeners !== undefined &&
          panel instanceof view.HTMLDialogElement &&
          panel.isConnected &&
          panel.open &&
          panel.matches(':modal')
        )
          return panel;
      }
      return null;
    },
    register(options) {
      if ([...entries.values()].some((entry) => entry.panel === options.panel)) {
        throw new Error('Overlay panel already registered.');
      }
      // Infer only an unscoped interactive overlay whose origin AND panel are
      // physically within a registered native modal/interactive panel. Explicit
      // ownership remains authoritative; DOM inference cannot bypass inertness.
      let parentId = options.parentId;
      if (
        parentId === null &&
        options.inferParent !== false &&
        options.kind === 'interactive' &&
        options.scopeId === undefined &&
        options.origin !== undefined
      ) {
        const origin = options.origin;
        for (const [candidate, entry] of [...entries].reverse()) {
          const snapshot = coordinator.find(candidate);
          if (
            snapshot !== undefined &&
            snapshot.kind !== 'passive' &&
            snapshot.scopeId === undefined &&
            composedContains(entry.panel, origin) &&
            composedContains(entry.panel, options.panel)
          ) {
            parentId = candidate;
            break;
          }
        }
      }
      const id = coordinator.register({
        parentId,
        ...(options.scopeId === undefined ? {} : { scopeId: options.scopeId }),
        kind: options.kind,
        dismissOnEscape: options.dismissOnEscape,
        dismissOnOutside: options.dismissOnOutside,
      });
      const { handle, retire } = createHandle(state, id);
      let nativeListeners: ResourceHandle | undefined;
      try {
        if (options.nativeDialog === true) {
          const dialog = requireNativeDialog(options.panel);
          nativeListeners = bindNativeDialog(dialog, id);
        }
        entries.set(id, {
          panel: options.panel,
          origin: options.origin,
          onDismiss: options.onDismiss,
          onDispose: options.onDispose,
          retire,
          nativeListeners,
        });
        refreshShadowObservers();
      } catch (error) {
        entries.delete(id);
        coordinator.removeSubtree(id);
        retire();
        try {
          nativeListeners?.dispose();
          refreshShadowObservers();
        } catch (cleanupError) {
          throw new AggregateError([error, cleanupError], 'Native dialog registration failed.');
        }
        throw error;
      }
      if (nativeListeners !== undefined)
        document.dispatchEvent(new DocumentEvent(modalChangeEvent));
      return handle;
    },
    remove,
    setInteractionEnabled(id, enabled) {
      coordinator.setInteractionEnabled(id, enabled);
    },
    releaseIfEmpty,
  };

  try {
    listeners.own(() => {
      documentObserver.disconnect();
      for (const observer of rootObservers.values()) observer.disconnect();
      rootObservers.clear();
    });
    documentObserver.observe(document, { childList: true, subtree: true });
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

function requireNativeDialog(panel: Element): HTMLDialogElement {
  const realm = panel.ownerDocument.defaultView;
  if (
    realm === null ||
    !(panel instanceof realm.HTMLDialogElement) ||
    !panel.open ||
    !panel.matches(':modal')
  ) {
    throw new Error(
      'Native dialog registration requires an open modal dialog in its own document.',
    );
  }
  return panel;
}

export function registerDocumentOverlay(options: DocumentOverlayOptions): DocumentOverlayHandle {
  const document = options.panel.ownerDocument;
  if (document.defaultView === null) throw new Error('A browser document is required.');
  validateElement(options.panel, document);
  if (options.origin !== undefined) validateElement(options.origin, document);
  if (options.nativeDialog === true) {
    if (options.kind !== 'modal')
      throw new Error('Native dialog registration requires modal kind.');
    requireNativeDialog(options.panel);
  }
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
