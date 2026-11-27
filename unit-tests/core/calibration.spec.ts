// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectFixedPosition, resolveClippingBounds } from '../../projects/core/src/public-api';
import type { FixedPositionHandle } from '../../projects/core/src/public-api';
const handles: FixedPositionHandle[] = [];
class TestResizeObserver {
  observe(): void {
    /* mocked layout */
  }
  disconnect(): void {
    /* mocked layout */
  }
}
afterEach(() => {
  for (const handle of handles.splice(0).reverse()) handle.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
function fixture() {
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  const wrapper = document.createElement('div');
  wrapper.style.transform = 'matrix(2, 0, 0, 3, 10, 20)';
  const origin = document.createElement('button');
  const panel = document.createElement('div');
  panel.style.position = 'fixed';
  panel.style.left = '7px';
  wrapper.append(panel);
  document.body.append(origin, wrapper);
  vi.spyOn(origin, 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 60, 40, 20));
  vi.spyOn(panel, 'getBoundingClientRect').mockImplementation(
    () =>
      new DOMRect(
        10 + 2 * (Number.parseFloat(panel.style.left) || 0),
        20 + 3 * (Number.parseFloat(panel.style.top) || 0),
        40,
        30,
      ),
  );
  const options = {
    origin,
    panel,
    coordinateMode: 'calibrated',
    placement: 'bottom-start',
    getBounds: () => ({ x: 0, y: 0, width: 300, height: 300 }),
    onError: vi.fn(),
  } as const;
  return { wrapper, panel, options };
}
describe('calibrated fixed positioning', () => {
  it('maps the viewport result into local insets and restores original values', () => {
    const { panel, options } = fixture();
    const handle = connectFixedPosition(options);
    handles.push(handle);
    expect(handle.position).toMatchObject({ x: 50, y: 80 });
    expect(panel.style.left).toBe('20px');
    expect(panel.style.top).toBe('20px');
    handle.dispose();
    expect(panel.style.left).toBe('7px');
  });
  it.each([
    ['translate', '40px 30px'],
    ['translate', '12.5px'],
    ['translate', '25% 10%'],
    ['scale', '1.25'],
    ['scale', '1.5 0.75'],
  ])('admits supported individual %s: %s in calibrated mode', (property, value) => {
    const { wrapper, panel, options } = fixture();

    wrapper.style.transform = 'none';
    wrapper.style.setProperty(property, value);

    expect(window.getComputedStyle(wrapper).getPropertyValue(property)).not.toBe('');

    const handle = connectFixedPosition(options);
    handles.push(handle);

    expect(handle.position).toMatchObject({ x: 50, y: 80 });
    expect(panel.style.left).toBe('20px');
    expect(panel.style.top).toBe('20px');

    handle.dispose();

    expect(panel.style.left).toBe('7px');
    expect(panel.style.top).toBe('');
  });

  it.each([
    ['scale', '0'],
    ['scale', '-1'],
    ['scale', '1 -2'],
    ['scale', '1 1 2'],
    ['translate', '10px 20px 30px'],
    ['rotate', '15deg'],
    ['perspective', '500px'],
  ])('rejects unsupported individual %s: %s', (property, value) => {
    const { wrapper, panel, options } = fixture();

    wrapper.style.transform = 'none';
    wrapper.style.setProperty(property, value);

    expect(window.getComputedStyle(wrapper).getPropertyValue(property)).not.toBe('');

    expect(() => connectFixedPosition(options)).toThrow();

    expect(panel.style.left).toBe('7px');
    expect(panel.style.top).toBe('');
  });

  it('admits combined individual and matrix transforms in calibrated mode', () => {
    const { wrapper, options } = fixture();

    wrapper.style.translate = '10px 20px';
    wrapper.style.scale = '1.25 0.75';

    const handle = connectFixedPosition(options);
    handles.push(handle);

    expect(handle.position).toMatchObject({ x: 50, y: 80 });
  });

  it.each([
    ['translate', '40px 30px'],
    ['scale', '1.25'],
  ])('does not extend the viewport-only contract for %s', (property, value) => {
    const { wrapper, panel, options } = fixture();

    wrapper.style.transform = 'none';
    wrapper.style.setProperty(property, value);

    expect(() =>
      connectFixedPosition({
        ...options,
        coordinateMode: 'viewport',
      }),
    ).toThrow('Unsupported fixed positioning context.');

    expect(panel.style.left).toBe('7px');
  });

  it.each([
    ['translate', '40px 30px'],
    ['scale', '1.25'],
  ])('preserves conservative clipping rejection for %s', (property, value) => {
    const { wrapper, options } = fixture();

    wrapper.style.transform = 'none';
    wrapper.style.overflow = 'hidden';
    wrapper.style.setProperty(property, value);
    wrapper.append(options.origin);

    expect(() =>
      resolveClippingBounds(options.origin, {
        x: 0,
        y: 0,
        width: 300,
        height: 300,
      }),
    ).toThrow('Individual transforms in clipping ancestry require explicit bounds.');
  });

  it('rejects a rotated mapping without changing owned styles', () => {
    const { wrapper, panel, options } = fixture();
    wrapper.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
    expect(() => connectFixedPosition(options)).toThrow();
    expect(panel.style.left).toBe('7px');
  });
});
