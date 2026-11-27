// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { observeElementVisibility } from '../../projects/core/src/public-api';
import type {
  ElementVisibilityHandle,
  ElementVisibilityState,
} from '../../projects/core/src/public-api';

class TestIntersectionObserver {
  static instances: TestIntersectionObserver[] = [];
  static failObserve = false;

  readonly observe = vi.fn(() => {
    if (TestIntersectionObserver.failObserve) {
      throw new Error('Observation setup failed');
    }
  });

  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();
  readonly takeRecords = vi.fn(() => []);

  readonly options: IntersectionObserverInit;

  constructor(
    private readonly callback: (entries: IntersectionObserverEntry[]) => void,
    options: IntersectionObserverInit = {},
  ) {
    this.options = options;
    TestIntersectionObserver.instances.push(this);
  }

  emit(target: Element, width: number, height: number, isIntersecting = true): void {
    this.callback([
      {
        target,
        time: 0,
        rootBounds: null,
        boundingClientRect: new DOMRect(0, 0, 40, 30),
        intersectionRect: new DOMRect(0, 0, width, height),
        intersectionRatio: (width * height) / 1200,
        isIntersecting,
      },
    ]);
  }
}

class TestResizeObserver {
  static instances: TestResizeObserver[] = [];

  readonly observe = vi.fn();
  readonly disconnect = vi.fn();

  constructor(readonly notify: () => void) {
    TestResizeObserver.instances.push(this);
  }
}

const handles: ElementVisibilityHandle[] = [];
const frames = new Map<number, FrameRequestCallback>();

let nextFrame = 0;

function flushFrames(): void {
  const pending = [...frames.values()];
  frames.clear();

  for (const callback of pending) callback(0);
}

function latestObserver(): TestIntersectionObserver {
  const observer = TestIntersectionObserver.instances.at(-1);

  if (observer === undefined) {
    throw new Error('Missing test intersection observer');
  }

  return observer;
}

function fixture() {
  const parent = document.createElement('div');
  const element = document.createElement('button');

  element.style.visibility = 'visible';

  parent.append(element);
  document.body.append(parent);

  const rect = new DOMRect(0, 0, 40, 30);

  const clientRects = vi.spyOn(element, 'getClientRects').mockReturnValue(
    Object.assign([rect], {
      item: (index: number) => (index === 0 ? rect : null),
    }),
  );

  const checkVisibility = vi.fn(() => true);

  Object.defineProperty(element, 'checkVisibility', {
    configurable: true,
    value: checkVisibility,
  });

  const onChange = vi.fn<(state: ElementVisibilityState) => void>();
  const onError = vi.fn<(error: unknown) => void>();

  const options = { element, onChange, onError };

  const start = () => {
    const handle = observeElementVisibility(options);
    handles.push(handle);
    return handle;
  };

  return {
    parent,
    element,
    clientRects,
    checkVisibility,
    options,
    onChange,
    onError,
    start,
  };
}

beforeEach(() => {
  TestIntersectionObserver.instances = [];
  TestIntersectionObserver.failObserve = false;
  TestResizeObserver.instances = [];

  frames.clear();
  nextFrame = 0;

  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
  vi.stubGlobal('ResizeObserver', TestResizeObserver);

  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const id = nextFrame++;
    frames.set(id, callback);
    return id;
  });

  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id);
  });
});

afterEach(() => {
  for (const handle of handles.splice(0).reverse()) {
    handle.dispose();
  }

  document.body.replaceChildren();

  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  frames.clear();
});

describe('element visibility observation', () => {
  it('starts pending without synchronous notification', () => {
    const { start, onChange } = fixture();
    const handle = start();

    expect(handle.state).toBe('pending');
    expect(handle.disposed).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('uses the smallest positive Float32 intersection threshold', () => {
    const { start } = fixture();

    start();

    expect(latestObserver().options.threshold).toEqual([2 ** -149]);
  });

  it('classifies full and partial intersection without duplicates', () => {
    const { element, start, onChange } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);
    observer.emit(element, 20, 30);

    expect(handle.state).toBe('visible');
    expect(onChange.mock.calls).toEqual([['visible']]);
  });

  it('rejects zero-area adjacency and reports visibility restoration', () => {
    const { element, start, onChange } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);
    observer.emit(element, 0, 30);
    observer.emit(element, 0, 0, false);
    observer.emit(element, 20, 30);

    expect(handle.state).toBe('visible');
    expect(onChange.mock.calls).toEqual([['visible'], ['not-visible'], ['visible']]);
  });

  it('respects CSS renderability independently of intersection', () => {
    const { element, start, checkVisibility, onChange } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);

    checkVisibility.mockReturnValue(false);
    observer.emit(element, 40, 30);

    checkVisibility.mockReturnValue(true);
    observer.emit(element, 40, 30);

    expect(handle.state).toBe('visible');
    expect(onChange.mock.calls).toEqual([['visible'], ['not-visible'], ['visible']]);
  });

  it('respects computed visibility despite positive intersection', () => {
    const { element, start } = fixture();
    const handle = start();

    element.style.visibility = 'hidden';
    latestObserver().emit(element, 40, 30);

    expect(handle.state).toBe('not-visible');
  });

  it('rejects an element without rendered client rectangles', () => {
    const { element, start, clientRects } = fixture();

    clientRects.mockReturnValue(Object.assign([], { item: () => null }));

    const handle = start();

    latestObserver().emit(element, 40, 30);

    expect(handle.state).toBe('not-visible');
  });

  it('supports scoped fallback without checkVisibility', () => {
    const { element, start } = fixture();

    Object.defineProperty(element, 'checkVisibility', {
      configurable: true,
      value: undefined,
    });

    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);
    expect(handle.state).toBe('visible');

    element.style.visibility = 'hidden';
    observer.emit(element, 40, 30);

    expect(handle.state).toBe('not-visible');
  });

  it('ignores intersection entries for unrelated elements', () => {
    const { parent, start, onChange } = fixture();
    const handle = start();

    latestObserver().emit(parent, 40, 30);

    expect(handle.state).toBe('pending');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('coalesces invalidation and discards samples during scheduled refresh', () => {
    const { parent, element, start, onChange } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);

    handle.requestUpdate();
    handle.requestUpdate();

    parent.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));

    TestResizeObserver.instances[0]?.notify();

    expect(frames.size).toBe(1);
    expect(frames.has(0)).toBe(true);

    observer.emit(element, 0, 0, false);
    expect(handle.state).toBe('visible');

    flushFrames();

    expect(observer.unobserve).toHaveBeenCalledTimes(1);
    expect(observer.takeRecords).toHaveBeenCalledTimes(1);
    expect(observer.observe).toHaveBeenCalledTimes(2);
    expect(TestIntersectionObserver.instances).toHaveLength(1);

    observer.emit(element, 0, 0, false);

    expect(handle.state).toBe('not-visible');
    expect(onChange.mock.calls).toEqual([['visible'], ['not-visible']]);
  });

  it('invalidates after relevant origin and ancestor mutations', async () => {
    const { parent, element, start, checkVisibility } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);

    parent.classList.add('hidden');
    element.setAttribute('hidden', '');

    await Promise.resolve();

    expect(frames.size).toBe(1);

    flushFrames();

    checkVisibility.mockReturnValue(false);
    observer.emit(element, 40, 30);

    expect(handle.state).toBe('not-visible');
  });

  it('retires before reporting terminal detachment', async () => {
    const { element, start, onChange } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);

    onChange.mockImplementation((state) => {
      if (state === 'detached') {
        expect(handle.disposed).toBe(true);
      }
    });

    handle.requestUpdate();
    element.remove();

    await Promise.resolve();

    expect(handle.state).toBe('detached');
    expect(handle.disposed).toBe(true);
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);

    observer.emit(element, 40, 30);

    expect(onChange.mock.calls).toEqual([['visible'], ['detached']]);
  });

  it('preserves same-turn detach and restoration to unchanged ancestry', async () => {
    const { parent, element, start, onError } = fixture();
    const handle = start();

    element.remove();
    parent.append(element);

    await Promise.resolve();

    expect(handle.disposed).toBe(false);
    expect(onError).not.toHaveBeenCalled();
  });

  it('retires changed ancestry and requires reconnection', async () => {
    const { element, start, onError } = fixture();
    const handle = start();

    const replacement = document.createElement('div');
    document.body.append(replacement);
    replacement.append(element);

    await Promise.resolve();

    expect(handle.disposed).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(String(onError.mock.calls[0]?.[0])).toContain('reconnect required');
  });

  it('releases resources and ignores callbacks after disposal', async () => {
    const { parent, element, start, onChange, onError } = fixture();
    const handle = start();
    const observer = latestObserver();

    observer.emit(element, 40, 30);

    handle.requestUpdate();

    const staleFrame = frames.get(0);

    handle.dispose();
    handle.dispose();

    expect(handle.disposed).toBe(true);
    expect(handle.state).toBe('visible');
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(TestResizeObserver.instances[0]?.disconnect).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);

    parent.classList.add('hidden');
    parent.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));

    handle.requestUpdate();

    staleFrame?.(0);
    observer.emit(element, 0, 0, false);
    TestResizeObserver.instances[0]?.notify();

    await Promise.resolve();

    expect(frames.size).toBe(0);
    expect(observer.observe).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls).toEqual([['visible']]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('allows disposal from the consumer notification', () => {
    const { element, start, onChange } = fixture();
    const handle = start();

    onChange.mockImplementation(() => {
      handle.dispose();
    });

    latestObserver().emit(element, 40, 30);

    expect(handle.state).toBe('visible');
    expect(handle.disposed).toBe(true);
  });

  it('retires after consumer callback failure', () => {
    const { element, start, onChange, onError } = fixture();
    const handle = start();
    const failure = new Error('Consumer notification failed');

    onChange.mockImplementation(() => {
      throw failure;
    });

    latestObserver().emit(element, 40, 30);

    expect(handle.disposed).toBe(true);
    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
  });

  it('releases resources when initial observation fails', () => {
    const { options, onChange, onError } = fixture();

    TestIntersectionObserver.failObserve = true;

    expect(() => observeElementVisibility(options)).toThrow('Observation setup failed');

    expect(latestObserver().disconnect).toHaveBeenCalledTimes(1);
    expect(TestResizeObserver.instances[0]?.disconnect).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });

  it('rejects a disconnected element at setup', () => {
    const { element, options } = fixture();

    element.remove();

    expect(() => observeElementVisibility(options)).toThrow('connected browser element');

    expect(TestIntersectionObserver.instances).toHaveLength(0);
  });

  it('rejects unavailable required observation APIs', () => {
    const { options } = fixture();

    vi.stubGlobal('IntersectionObserver', undefined);

    expect(() => observeElementVisibility(options)).toThrow('observation APIs are unavailable');
  });
});
