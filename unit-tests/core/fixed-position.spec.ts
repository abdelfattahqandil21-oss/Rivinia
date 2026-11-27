// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectFixedPosition } from '../../projects/core/src/public-api';
import type { FixedPositionHandle } from '../../projects/core/src/public-api';

const handles: FixedPositionHandle[] = [];
const disconnect = vi.fn();
class TestResizeObserver {
  observe(): void {
    /* fixture has no layout engine */
  }
  disconnect(): void {
    disconnect();
  }
}

function fixture() {
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  const origin = document.createElement('button');
  const panel = document.createElement('div');
  panel.style.position = 'fixed';
  document.body.append(origin, panel);
  const anchor = vi
    .spyOn(origin, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(20, 30, 40, 10));
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 30, 20));
  const onError = vi.fn();
  const options = {
    origin,
    panel,
    placement: 'bottom-start',
    gap: 5,
    getBounds: () => ({ x: 0, y: 0, width: 200, height: 200 }),
    onError,
  } as const;
  return { origin, panel, anchor, options, onError };
}

afterEach(() => {
  for (const handle of handles.splice(0).reverse()) handle.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  disconnect.mockClear();
  document.body.replaceChildren();
});

describe('fixed positioning connection', () => {
  it('uses the pure geometry result and restores owned inline styles', () => {
    const { panel, options } = fixture();
    panel.style.setProperty('left', '7px', 'important');
    const handle = connectFixedPosition(options);
    handles.push(handle);
    expect(handle.position).toMatchObject({ x: 20, y: 45, fits: true });
    expect(panel.style.left).toBe('20px');
    expect(panel.style.top).toBe('45px');
    handle.dispose();
    expect(panel.style.left).toBe('7px');
    expect(panel.style.getPropertyPriority('left')).toBe('important');
    expect(panel.style.top).toBe('');
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('updates after anchor movement and rejects a duplicate connection', () => {
    const { anchor, options } = fixture();
    const handle = connectFixedPosition(options);
    handles.push(handle);
    expect(() => connectFixedPosition(options)).toThrow();
    anchor.mockReturnValue(new DOMRect(60, 70, 40, 10));
    expect(handle.update()).toMatchObject({ x: 60, y: 85 });
  });

  it('rejects a transformed containing block', () => {
    const { panel, options } = fixture();
    const wrapper = document.createElement('div');
    wrapper.style.transform = 'translateX(10px)';
    document.body.append(wrapper);
    wrapper.append(panel);
    expect(() => connectFixedPosition(options)).toThrow('Unsupported fixed positioning context');
    expect(panel.style.left).toBe('');
  });

  it('coalesces requested frames and cancels pending work on disposal', () => {
    const { options, anchor } = fixture();
    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      /* fixture */
    });
    const handle = connectFixedPosition(options);
    handles.push(handle);
    handle.requestUpdate();
    handle.requestUpdate();
    expect(request).toHaveBeenCalledTimes(1);
    const callback = request.mock.calls[0]?.[0];
    handle.dispose();
    expect(cancel).toHaveBeenCalledWith(0);
    callback?.(12);
    expect(anchor).toHaveBeenCalledTimes(1);
  });

  it('retains a detached last-position snapshot after terminal retirement', () => {
    const { options, anchor } = fixture();
    const handle = connectFixedPosition(options);
    handles.push(handle);
    const first = handle.position;
    const second = handle.position;
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.overflow).not.toBe(first.overflow);
    anchor.mockReturnValue(new DOMRect(60, 70, 40, 10));
    const updated = handle.update();
    handle.dispose();
    expect(handle.position).toEqual(updated);
    expect(handle.position).not.toBe(updated);
    expect(handle.disposed).toBe(true);
    expect(() => handle.update()).toThrow('disposed');
    handle.requestUpdate();
    handle.dispose();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('schedules an update for an origin dir mutation', async () => {
    const { origin, options } = fixture();
    origin.style.direction = 'ltr';

    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);

    const handle = connectFixedPosition(options);
    handles.push(handle);

    expect(handle.position.x).toBe(20);

    // Simulate the computed direction independently of jsdom inheritance.
    origin.style.direction = 'rtl';

    await Promise.resolve();

    expect(request).not.toHaveBeenCalled();

    origin.dir = 'rtl';

    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);
    request.mock.calls[0]?.[0](12);

    expect(handle.position.x).toBe(30);
  });

  it('schedules an update for an ancestor dir mutation alone', async () => {
    const { origin, options } = fixture();
    const wrapper = document.createElement('div');

    wrapper.dir = 'ltr';
    document.body.append(wrapper);
    wrapper.append(origin);

    origin.style.direction = 'ltr';

    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);

    const handle = connectFixedPosition(options);
    handles.push(handle);

    expect(handle.position.x).toBe(20);
    expect(origin.hasAttribute('dir')).toBe(false);

    // Simulate the resolved direction; only the ancestor supplies a dir notification.
    origin.style.direction = 'rtl';

    await Promise.resolve();

    expect(request).not.toHaveBeenCalled();

    wrapper.dir = 'rtl';

    await Promise.resolve();

    expect(origin.hasAttribute('dir')).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);

    request.mock.calls[0]?.[0](12);

    expect(handle.position.x).toBe(30);
  });

  it('coalesces direction notifications across mutation deliveries', async () => {
    const { origin, options } = fixture();
    const wrapper = document.createElement('div');

    document.body.append(wrapper);
    wrapper.append(origin);
    origin.style.direction = 'ltr';

    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);

    const handle = connectFixedPosition(options);
    handles.push(handle);

    wrapper.dir = 'rtl';

    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);

    origin.dir = 'rtl';

    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);

    origin.style.direction = 'rtl';
    request.mock.calls[0]?.[0](12);

    expect(handle.position.x).toBe(30);

    wrapper.dir = 'ltr';

    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(2);
  });

  it('disconnects direction observation and cancels its pending frame', async () => {
    const { origin, options, anchor } = fixture();

    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
      /* fixture */
    });
    const disconnectDirection = vi.spyOn(MutationObserver.prototype, 'disconnect');

    const handle = connectFixedPosition(options);
    handles.push(handle);

    origin.dir = 'rtl';

    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);

    const callback = request.mock.calls[0]?.[0];

    handle.dispose();

    expect(handle.disposed).toBe(true);
    expect(disconnectDirection).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledWith(0);

    callback?.(12);

    expect(anchor).toHaveBeenCalledTimes(1);

    request.mockClear();

    origin.dir = 'ltr';

    await Promise.resolve();

    expect(request).not.toHaveBeenCalled();
  });

  it('does not observe direction changes with explicit direction', async () => {
    const { origin, options } = fixture();
    const wrapper = document.createElement('div');

    document.body.append(wrapper);
    wrapper.append(origin);

    const request = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
    const observeDirection = vi.spyOn(MutationObserver.prototype, 'observe');

    const handle = connectFixedPosition({
      ...options,
      direction: 'ltr',
    });
    handles.push(handle);

    origin.style.direction = 'rtl';
    origin.dir = 'rtl';
    wrapper.dir = 'rtl';

    await Promise.resolve();

    expect(observeDirection).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(handle.position.x).toBe(20);
    expect(handle.update().x).toBe(20);
  });

  it('retires a detached origin on the next update', () => {
    const { origin, options } = fixture();
    const handle = connectFixedPosition(options);
    handles.push(handle);
    origin.remove();
    expect(() => handle.update()).toThrow();
    expect(handle.disposed).toBe(true);
  });
});
