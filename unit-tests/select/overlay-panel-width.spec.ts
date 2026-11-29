/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@rivinia/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rivinia/core')>();
  return {
    ...actual,
    raiseManualPopover: () => undefined,
    registerDocumentOverlay: () => ({
      disposed: false,
      dispose(): void {},
    }),
    connectFixedPosition: () => ({
      disposed: false,
      requestUpdate(): void {},
      dispose(): void {},
    }),
    observeElementVisibility: () => ({
      disposed: false,
      state: 'visible',
      requestUpdate(): void {},
      dispose(): void {},
    }),
  };
});

import { connectRiviniaSelectPanel } from '../../projects/select/src/overlay/floating-panel';

class FakeResizeObserver {
  static readonly instances: FakeResizeObserver[] = [];
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(): void {}

  disconnect(): void {
    this.disconnected = true;
  }

  trigger(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

describe('Select floating-panel width ownership', () => {
  let previousResizeObserver: PropertyDescriptor | undefined;

  beforeEach(() => {
    FakeResizeObserver.instances.length = 0;
    previousResizeObserver = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: FakeResizeObserver,
    });
  });

  afterEach(() => {
    if (previousResizeObserver === undefined) {
      Reflect.deleteProperty(window, 'ResizeObserver');
    } else {
      Object.defineProperty(window, 'ResizeObserver', previousResizeObserver);
    }
    document.body.replaceChildren();
  });

  it('matches the trigger width, follows responsive width changes and restores owned styles', () => {
    const origin = document.createElement('button');
    const panel = document.createElement('div');
    let width = 320;
    let height = 40;

    Object.defineProperty(origin, 'getBoundingClientRect', {
      configurable: true,
      value: () =>
        ({
          x: 0,
          y: 0,
          width,
          height,
          top: 0,
          right: width,
          bottom: height,
          left: 0,
          toJSON: () => ({}),
        }) as DOMRect,
    });
    Object.defineProperty(panel, 'matches', {
      configurable: true,
      value: () => false,
    });
    Object.defineProperty(panel, 'hidePopover', {
      configurable: true,
      value: () => undefined,
    });

    panel.style.setProperty('--rv-select-panel-inline-size', '7px', 'important');
    document.body.append(origin, panel);

    const handle = connectRiviniaSelectPanel({
      origin,
      panel,
      parentId: null,
      placement: 'bottom-start',
      onClose: () => undefined,
      onError: () => undefined,
    });

    expect(panel.style.getPropertyValue('--rv-select-panel-inline-size')).toBe('320px');
    expect(panel.style.getPropertyValue('--rv-select-origin-block-size')).toBe('40px');

    const observer = FakeResizeObserver.instances[0];
    if (observer === undefined) throw new Error('Select did not observe its trigger width');

    width = 280;
    height = 56;
    observer.trigger();
    expect(panel.style.getPropertyValue('--rv-select-panel-inline-size')).toBe('280px');
    expect(panel.style.getPropertyValue('--rv-select-origin-block-size')).toBe('56px');

    handle.dispose();
    expect(panel.style.getPropertyValue('--rv-select-origin-block-size')).toBe('');
    expect(observer.disconnected).toBe(true);
    expect(panel.style.getPropertyValue('--rv-select-panel-inline-size')).toBe('7px');
    expect(panel.style.getPropertyPriority('--rv-select-panel-inline-size')).toBe('important');
  });
});
