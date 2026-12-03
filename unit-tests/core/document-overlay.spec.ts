// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  registerDocumentOverlay,
  observeActiveNativeModal,
} from '../../projects/core/src/public-api';
import type {
  DocumentOverlayHandle,
  DocumentOverlayOptions,
} from '../../projects/core/src/public-api';

const handles: DocumentOverlayHandle[] = [];

function element(parent: Element | ShadowRoot = document.body): HTMLElement {
  const node = document.createElement('div');
  parent.append(node);
  return node;
}

function register(
  panel: Element,
  options: Partial<DocumentOverlayOptions> = {},
): DocumentOverlayHandle {
  const handle = registerDocumentOverlay({
    panel,
    parentId: null,
    kind: 'interactive',
    dismissOnEscape: true,
    dismissOnOutside: true,
    onDismiss: () => {
      /* domain chooses whether to close */
    },
    ...options,
  });
  handles.push(handle);
  return handle;
}

function escape(target: Element): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    composed: true,
    cancelable: true,
  });
  target.dispatchEvent(event);
  return event;
}

function pointer(target: Element, type: string, options: PointerEventInit = {}): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    composed: true,
    cancelable: true,
    pointerId: 1,
    isPrimary: true,
    button: 0,
    pointerType: 'touch',
    ...options,
  });
  target.dispatchEvent(event);
  return event;
}

function tap(target: Element): void {
  pointer(target, 'pointerdown');
  pointer(target, 'pointerup');
}

afterEach(() => {
  for (const handle of handles.splice(0).reverse()) {
    handle.dispose();
  }
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('document overlay adapter', () => {
  it('observes registered native modal transitions and stops delivery after disposal', () => {
    const seen: (HTMLDialogElement | null)[] = [];
    const watch = observeActiveNativeModal(document, (dialog) => {
      seen.push(dialog);
    });
    const native = () => {
      const dialog = document.createElement('dialog');
      dialog.open = true;
      document.body.append(dialog);
      vi.spyOn(dialog, 'matches').mockImplementation((selector) => selector === ':modal');
      return dialog;
    };
    try {
      const first = native();
      const parent = register(first, { kind: 'modal', nativeDialog: true });
      const second = native();
      const child = register(second, { kind: 'modal', nativeDialog: true, parentId: parent.id });
      const passive = register(element(), {
        kind: 'passive',
        dismissOnEscape: false,
        dismissOnOutside: false,
      });
      passive.dispose();
      expect(seen).toEqual([null, first, second]);
      child.dispose();
      parent.dispose();
      expect(seen).toEqual([null, first, second, first, null]);
    } finally {
      watch.dispose();
    }
    const next = register(native(), { kind: 'modal', nativeDialog: true });
    next.dispose();
    expect(seen).toHaveLength(5);
  });
  it('shares listeners and releases them when the last registration is removed', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const first = register(element());
    const second = register(element());
    const names = ['keydown', 'pointerdown', 'pointermove', 'pointercancel', 'pointerup'];
    for (const name of names)
      expect(add.mock.calls.filter(([type]) => type === name)).toHaveLength(1);
    first.dispose();
    for (const name of names)
      expect(remove.mock.calls.filter(([type]) => type === name)).toHaveLength(0);
    second.dispose();
    for (const name of names)
      expect(remove.mock.calls.filter(([type]) => type === name)).toHaveLength(1);
    register(element());
    for (const name of names)
      expect(add.mock.calls.filter(([type]) => type === name)).toHaveLength(2);
  });

  it('targets the nested participant and leaves passive overlays out of Escape ownership', () => {
    const parentDismiss = vi.fn();
    const childDismiss = vi.fn();
    const toastDismiss = vi.fn();
    const panel = element();
    const parent = register(panel, { kind: 'modal', onDismiss: parentDismiss });
    const child = element(panel);
    const childHandle = register(child, { parentId: parent.id, onDismiss: childDismiss });
    register(element(), {
      kind: 'passive',
      dismissOnEscape: false,
      dismissOnOutside: false,
      onDismiss: toastDismiss,
    });
    expect(escape(child).defaultPrevented).toBe(true);
    expect(childDismiss).toHaveBeenCalledTimes(1);
    expect(parentDismiss).not.toHaveBeenCalled();
    expect(toastDismiss).not.toHaveBeenCalled();
    childHandle.dispose();
    escape(panel);
    expect(parentDismiss).toHaveBeenCalledTimes(1);
  });

  it('honors already handled Escape and does not request close for key repeats', () => {
    const panel = element();
    const dismiss = vi.fn();
    register(panel, { onDismiss: dismiss });
    panel.addEventListener(
      'keydown',
      (event) => {
        event.preventDefault();
      },
      { once: true },
    );
    escape(panel);
    panel.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true }),
    );
    expect(dismiss).not.toHaveBeenCalled();
    escape(panel);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('maps open shadow DOM event paths and protects the origin', () => {
    const shadow = element().attachShadow({ mode: 'open' });
    const panel = element(shadow);
    const child = element(panel);
    const origin = element();
    const dismiss = vi.fn();
    register(panel, { origin, onDismiss: dismiss });
    tap(child);
    tap(origin);
    expect(dismiss).not.toHaveBeenCalled();
    escape(child);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('requires a stable outside tap and ignores drag, cancel and new registrations', () => {
    const panel = element();
    const outside = element();
    const dismiss = vi.fn();
    register(panel, { onDismiss: dismiss });
    pointer(outside, 'pointerdown');
    pointer(outside, 'pointermove', { clientX: 20 });
    pointer(outside, 'pointerup');
    pointer(outside, 'pointerdown');
    pointer(outside, 'pointerdown', { pointerId: 2, isPrimary: false });
    pointer(outside, 'pointerup');
    pointer(outside, 'pointerdown');
    pointer(outside, 'pointercancel');
    pointer(outside, 'pointerup');
    pointer(outside, 'pointerdown');
    pointer(panel, 'pointerup');
    pointer(outside, 'pointerdown');
    const newHandle = register(element());
    pointer(outside, 'pointerup');
    newHandle.dispose();
    expect(dismiss).not.toHaveBeenCalled();
    tap(outside);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('retires descendants before notifications and leaves independent roots active', () => {
    const calls: string[] = [];
    const parent = register(element(), {
      onDispose: () => {
        calls.push('parent');
      },
    });
    const child = register(element(), {
      parentId: parent.id,
      onDispose: () => {
        calls.push('child');
        expect(parent.disposed).toBe(true);
      },
    });
    const other = register(element());
    parent.dispose();
    expect(child.disposed).toBe(true);
    expect(other.disposed).toBe(false);
    expect(calls).toEqual(['child', 'parent']);
    child.dispose();
    expect(calls).toHaveLength(2);
  });

  it('rejects duplicate panels, foreign parents and detached elements', () => {
    const panel = element();
    const owner = register(panel);
    expect(() => register(panel)).toThrow();
    expect(() => register(element(), { parentId: Symbol() })).toThrow();
    expect(() => register(document.createElement('div'))).toThrow();
    expect(owner.disposed).toBe(false);
  });

  it('isolates separate documents and rejects cross-document origins', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const foreign = frame.contentDocument;
    if (foreign === null) throw new Error('Missing iframe document.');
    const panel = foreign.createElement('div');
    foreign.body.append(panel);
    const outer = register(element());
    const inner = register(panel);
    expect(() => register(element(), { origin: panel })).toThrow();
    expect(() => register(foreign.body, { parentId: outer.id })).toThrow();
    outer.dispose();
    expect(inner.disposed).toBe(false);
  });

  it('rejects panels hidden inside closed shadow roots', () => {
    const shadow = element().attachShadow({ mode: 'closed' });
    expect(() => register(element(shadow))).toThrow();
  });

  it('retires disconnected participants on the next eligible interaction', () => {
    const panel = element();
    const dismiss = vi.fn();
    const handle = register(panel, { onDismiss: dismiss });
    panel.remove();
    escape(document.body);
    expect(handle.disposed).toBe(true);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('completes cleanup even if a descendant notification throws', () => {
    const notified = vi.fn();
    const parent = register(element(), { onDispose: notified });
    const child = register(element(), {
      parentId: parent.id,
      onDispose: () => {
        throw new Error('cleanup');
      },
    });
    expect(() => {
      parent.dispose();
    }).toThrow(AggregateError);
    expect(child.disposed).toBe(true);
    expect(parent.disposed).toBe(true);
    expect(notified).toHaveBeenCalledTimes(1);
  });
});

describe('application scope and detach observation', () => {
  it('shares the document but rejects parents owned by another application', () => {
    const a = Symbol('a');
    const b = Symbol('b');
    const first = register(element(), { scopeId: a });
    const second = register(element(), { scopeId: b });
    expect(() => register(element(), { scopeId: b, parentId: first.id })).toThrow();
    first.dispose();
    expect(second.disposed).toBe(false);
  });

  it('retires a detached origin and descendants without an interaction', async () => {
    const origin = element();
    const dismiss = vi.fn();
    const parent = register(element(), { origin, onDismiss: dismiss });
    const child = register(element(), { parentId: parent.id });
    origin.remove();
    await Promise.resolve();
    expect(parent.disposed).toBe(true);
    expect(child.disposed).toBe(true);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('observes open shadow roots and preserves same-turn reparenting', async () => {
    const shadow = element().attachShadow({ mode: 'open' });
    const panel = element(shadow);
    const handle = register(panel);
    panel.remove();
    shadow.append(panel);
    await Promise.resolve();
    expect(handle.disposed).toBe(false);
    panel.remove();
    await Promise.resolve();
    expect(handle.disposed).toBe(true);
  });

  it('preserves a pending detach when another registration refreshes observers', async () => {
    const shadow = element().attachShadow({ mode: 'open' });
    const panel = element(shadow);
    const handle = register(panel);
    panel.remove();
    const other = register(element());
    await Promise.resolve();
    expect(handle.disposed).toBe(true);
    expect(other.disposed).toBe(false);
  });

  it('refreshes observation after a move into another open shadow root', async () => {
    const first = element().attachShadow({ mode: 'open' });
    const second = element().attachShadow({ mode: 'open' });
    const panel = element(first);
    const handle = register(panel);
    second.append(panel);
    await Promise.resolve();
    expect(handle.disposed).toBe(false);
    panel.remove();
    await Promise.resolve();
    expect(handle.disposed).toBe(true);
  });
});

describe('physical ownership inference', () => {
  it('infers a nested interactive owner only when origin and panel share the registered modal', () => {
    const modal = element();
    const origin = element(modal);
    const panel = element(modal);
    const parentDismiss = vi.fn();
    const childDismiss = vi.fn();
    const parent = register(modal, { kind: 'modal', onDismiss: parentDismiss });
    const child = register(panel, { origin, onDismiss: childDismiss });
    expect(escape(panel).defaultPrevented).toBe(true);
    expect(childDismiss).toHaveBeenCalledTimes(1);
    expect(parentDismiss).not.toHaveBeenCalled();
    parent.dispose();
    expect(child.disposed).toBe(true);
  });
  it('does not infer an external portal or explicit independent participant', () => {
    const modal = element();
    const origin = element(modal);
    const external = element();
    const internal = element(modal);
    const parent = register(modal, { kind: 'modal' });
    const detached = register(external, { origin });
    const independent = register(internal, { origin, inferParent: false });
    parent.dispose();
    expect(detached.disposed).toBe(false);
    expect(independent.disposed).toBe(false);
  });
});
