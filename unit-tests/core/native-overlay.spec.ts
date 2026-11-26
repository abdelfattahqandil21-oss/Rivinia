// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { raiseManualPopover, registerDocumentOverlay } from '../../projects/core/src/public-api';
import type { DocumentOverlayHandle } from '../../projects/core/src/public-api';

const handles: DocumentOverlayHandle[] = [];

// jsdom fixture models native modal eligibility; actual top-layer behavior requires browsers.
function dialogFixture(): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  document.body.append(dialog);
  dialog.open = true;
  vi.spyOn(dialog, 'matches').mockImplementation((selector) => selector === ':modal');
  return dialog;
}

function cancel(dialog: HTMLDialogElement): Event {
  const event = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(event);
  return event;
}

afterEach(() => {
  for (const handle of handles.splice(0).reverse()) handle.dispose();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('native dialog integration', () => {
  it('prevents automatic close and delegates native cancel without closing the dialog', () => {
    const panel = dialogFixture();
    const dismiss = vi.fn();
    handles.push(
      registerDocumentOverlay({
        panel,
        kind: 'modal',
        parentId: null,
        nativeDialog: true,
        dismissOnEscape: true,
        dismissOnOutside: false,
        onDismiss: dismiss,
      }),
    );
    const event = cancel(panel);
    expect(event.defaultPrevented).toBe(true);
    expect(panel.open).toBe(true);
    expect(dismiss).toHaveBeenCalledWith({ id: handles[0]?.id, reason: 'native-cancel', event });
  });

  it('blocks non-dismissible native cancel and respects previously prevented events', () => {
    const panel = dialogFixture();
    const dismiss = vi.fn();
    handles.push(
      registerDocumentOverlay({
        panel,
        kind: 'modal',
        parentId: null,
        nativeDialog: true,
        dismissOnEscape: false,
        dismissOnOutside: false,
        onDismiss: dismiss,
      }),
    );
    expect(cancel(panel).defaultPrevented).toBe(true);
    expect(dismiss).not.toHaveBeenCalled();
    const other = dialogFixture();
    other.addEventListener('cancel', (event) => {
      event.preventDefault();
    });
    handles.push(
      registerDocumentOverlay({
        panel: other,
        kind: 'modal',
        parentId: null,
        nativeDialog: true,
        dismissOnEscape: true,
        dismissOnOutside: false,
        onDismiss: dismiss,
      }),
    );
    expect(cancel(other).defaultPrevented).toBe(true);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('routes native cancel to the eligible child and never to an unrelated modal', () => {
    const first = dialogFixture();
    const firstDismiss = vi.fn();
    const firstHandle = registerDocumentOverlay({
      panel: first,
      kind: 'modal',
      parentId: null,
      nativeDialog: true,
      dismissOnEscape: true,
      dismissOnOutside: false,
      onDismiss: firstDismiss,
    });
    handles.push(firstHandle);
    const second = dialogFixture();
    const secondDismiss = vi.fn();
    const secondHandle = registerDocumentOverlay({
      panel: second,
      kind: 'modal',
      parentId: firstHandle.id,
      nativeDialog: true,
      dismissOnEscape: true,
      dismissOnOutside: false,
      onDismiss: secondDismiss,
    });
    handles.push(secondHandle);
    const child = document.createElement('div');
    second.append(child);
    const childDismiss = vi.fn();
    handles.push(
      registerDocumentOverlay({
        panel: child,
        kind: 'interactive',
        parentId: secondHandle.id,
        dismissOnEscape: true,
        dismissOnOutside: true,
        onDismiss: childDismiss,
      }),
    );
    expect(cancel(first).defaultPrevented).toBe(true);
    expect(firstDismiss).not.toHaveBeenCalled();
    cancel(second);
    expect(childDismiss).toHaveBeenCalledTimes(1);
    expect(secondDismiss).not.toHaveBeenCalled();
  });

  it('retires closed dialog and descendants, ignoring a stale close after reopen', () => {
    const panel = dialogFixture();
    const onDispose = vi.fn();
    const dismiss = vi.fn();
    const handle = registerDocumentOverlay({
      panel,
      kind: 'modal',
      parentId: null,
      nativeDialog: true,
      dismissOnEscape: true,
      dismissOnOutside: false,
      onDismiss: dismiss,
      onDispose,
    });
    handles.push(handle);
    const child = document.createElement('div');
    panel.append(child);
    const childHandle = registerDocumentOverlay({
      panel: child,
      kind: 'interactive',
      parentId: handle.id,
      dismissOnEscape: true,
      dismissOnOutside: true,
      onDismiss: vi.fn(),
    });
    handles.push(childHandle);
    panel.dispatchEvent(new Event('close'));
    expect(handle.disposed).toBe(false);
    panel.open = false;
    panel.dispatchEvent(new Event('close'));
    expect(handle.disposed).toBe(true);
    expect(childHandle.disposed).toBe(true);
    expect(onDispose).toHaveBeenCalledTimes(1);
    expect(cancel(panel).defaultPrevented).toBe(false);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('rejects non-modal and closed native dialog registration', () => {
    const panel = dialogFixture();
    const options = {
      panel,
      parentId: null,
      nativeDialog: true,
      dismissOnEscape: true,
      dismissOnOutside: false,
      onDismiss: vi.fn(),
    } as const;
    expect(() => registerDocumentOverlay({ ...options, kind: 'interactive' })).toThrow();
    panel.open = false;
    expect(() => registerDocumentOverlay({ ...options, kind: 'modal' })).toThrow();
  });
});

describe('manual popover promotion', () => {
  it('reopens an already open manual popover in hide/show order', () => {
    const panel = document.createElement('div');
    document.body.append(panel);
    Object.defineProperty(panel, 'popover', { value: 'manual' });
    const order: string[] = [];
    Object.defineProperty(panel, 'hidePopover', {
      value: () => {
        order.push('hide');
      },
    });
    Object.defineProperty(panel, 'showPopover', {
      value: () => {
        order.push('show');
      },
    });
    vi.spyOn(panel, 'matches').mockImplementation((selector) => selector === ':popover-open');
    raiseManualPopover(panel);
    expect(order).toEqual(['hide', 'show']);
  });

  it('rejects disconnected and non-manual popovers', () => {
    const panel = document.createElement('div');
    expect(() => {
      raiseManualPopover(panel);
    }).toThrow();
    document.body.append(panel);
    Object.defineProperty(panel, 'popover', { value: 'auto' });
    expect(() => {
      raiseManualPopover(panel);
    }).toThrow();
  });
});
