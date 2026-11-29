// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  connectFixedPosition,
  acquireScrollLock,
  registerDocumentOverlay,
} from '../../projects/core/src/public-api';
import type { ResourceHandle } from '../../projects/core/src/public-api';

const handles: ResourceHandle[] = [];
afterEach(() => {
  for (const handle of handles.splice(0).reverse()) handle.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  document.documentElement.removeAttribute('style');
});
function positioningFixture() {
  const origin = document.createElement('button');
  const panel = document.createElement('div');
  panel.style.position = 'fixed';
  panel.style.setProperty('left', '7px', 'important');
  document.body.append(origin, panel);
  vi.spyOn(origin, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 40, 10));
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 30, 20));
  return {
    origin,
    panel,
    placement: 'bottom-start' as const,
    getBounds: () => ({ x: 0, y: 0, width: 200, height: 200 }),
    onError: vi.fn<(error: unknown) => void>(),
  };
}

describe('DOM lifecycle fault injection', () => {
  it('DOM-H01: rolls back positioning after ResizeObserver observation fails and permits reconnect', () => {
    const fixture = positioningFixture();
    const disconnect = vi.fn();
    class BrokenObserver {
      observe(): void {
        throw new Error('observe failure');
      }
      disconnect(): void {
        disconnect();
      }
    }
    vi.stubGlobal('ResizeObserver', BrokenObserver);
    expect(() => connectFixedPosition(fixture)).toThrow('observe failure');
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(fixture.panel.style.left).toBe('7px');
    expect(fixture.panel.style.getPropertyPriority('left')).toBe('important');
    expect(fixture.panel.style.top).toBe('');
    class WorkingObserver {
      observe(): void {
        /* no layout in jsdom */
      }
      disconnect(): void {
        disconnect();
      }
    }
    vi.stubGlobal('ResizeObserver', WorkingObserver);
    const handle = connectFixedPosition(fixture);
    handles.push(handle);
    expect(handle.position.x).toBe(20);
    handle.dispose();
    expect(disconnect).toHaveBeenCalledTimes(2);
  });
  it('DOM-H02: retires failed scheduled positioning, restores styles and ignores stale requests', () => {
    const fixture = positioningFixture();
    const disconnect = vi.fn();
    class Observer {
      observe(): void {
        /* fixture */
      }
      disconnect(): void {
        disconnect();
      }
    }
    vi.stubGlobal('ResizeObserver', Observer);
    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
    const handle = connectFixedPosition(fixture);
    handles.push(handle);
    handle.requestUpdate();
    const callback = request.mock.calls[0]?.[0];
    if (callback === undefined) throw new Error('Missing frame');
    fixture.origin.remove();
    callback(10);
    expect(handle.disposed).toBe(true);
    expect(fixture.onError).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(fixture.panel.style.left).toBe('7px');
    handle.requestUpdate();
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('DOM-H03: isolates scroll locks across document realms and release orders', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const other = frame.contentDocument;
    if (other === null) throw new Error('Missing iframe document');
    document.body.style.setProperty('overflow-y', 'scroll', 'important');
    other.body.style.setProperty('overflow-y', 'auto');
    const a = acquireScrollLock(document);
    const b = acquireScrollLock(document);
    const c = acquireScrollLock(other);
    handles.push(a, b, c);
    b.dispose();
    c.dispose();
    expect(other.body.style.overflowY).toBe('auto');
    expect(document.body.style.overflowY).toBe('hidden');
    a.dispose();
    expect(document.body.style.overflowY).toBe('scroll');
    expect(document.body.style.getPropertyPriority('overflow-y')).toBe('important');
  });
  it('DOM-H04: leaves no active registrations after repeated document lifecycles', () => {
    const panel = document.createElement('div');
    document.body.append(panel);
    const onDismiss = vi.fn();
    const onDispose = vi.fn();
    for (let i = 0; i < 250; i++) {
      const handle = registerDocumentOverlay({
        panel,
        parentId: null,
        kind: 'interactive',
        dismissOnEscape: true,
        dismissOnOutside: true,
        onDismiss,
        onDispose,
      });
      handles.push(handle);
      panel.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      handle.dispose();
      handle.dispose();
      panel.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      );
      expect(handle.disposed).toBe(true);
    }
    expect(onDismiss).toHaveBeenCalledTimes(250);
    expect(onDispose).toHaveBeenCalledTimes(250);
  });
});
