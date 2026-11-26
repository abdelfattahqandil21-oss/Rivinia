// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectFixedPosition } from '../../projects/core/src/public-api';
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
  it('rejects a rotated mapping without changing owned styles', () => {
    const { wrapper, panel, options } = fixture();
    wrapper.style.transform = 'matrix(0, 1, -1, 0, 0, 0)';
    expect(() => connectFixedPosition(options)).toThrow();
    expect(panel.style.left).toBe('7px');
  });
});
