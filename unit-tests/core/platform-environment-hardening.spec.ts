// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  composedContains,
  composedParent,
  createResourceScope,
  observeMediaQuery,
  resolvePlatformContext,
} from '../../projects/core/src/public-api';
import type { MediaQueryHandle } from '../../projects/core/src/public-api';

function mediaFixture(initial: boolean) {
  const target = new EventTarget();
  Object.defineProperty(target, 'matches', { value: initial });
  const add = vi.spyOn(target, 'addEventListener');
  const remove = vi.spyOn(target, 'removeEventListener');
  const query = vi.fn(() => target);
  const emit = (matches: boolean): void => {
    const event = new Event('change');
    Object.defineProperty(event, 'matches', { value: matches });
    target.dispatchEvent(event);
  };
  return { target, add, remove, query, emit };
}

function withMediaQuery(run: () => void, matchMedia: (query: string) => EventTarget): void {
  const previous = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: matchMedia });
  try {
    run();
  } finally {
    if (previous === undefined) Reflect.deleteProperty(window, 'matchMedia');
    else Object.defineProperty(window, 'matchMedia', previous);
  }
}

describe('platform and composed DOM hardening', () => {
  it('PLAT-H01: uses the iframe realm instead of the global window', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    try {
      const foreign = frame.contentDocument;
      if (foreign === null) throw new Error('Missing iframe document');
      const context = resolvePlatformContext(foreign);
      expect(context.kind).toBe('browser');
      if (context.kind !== 'browser') throw new Error('Expected browser realm');
      expect(context.document).toBe(foreign);
      expect(context.window).toBe(frame.contentWindow);
      expect(context.window).not.toBe(window);
      const host = foreign.createElement('div');
      const root = host.attachShadow({ mode: 'open' });
      const slot = foreign.createElement('slot');
      const child = foreign.createTextNode('foreign');
      root.append(slot);
      host.append(child);
      expect(composedParent(child)).toBe(slot);
      expect(composedContains(host, child)).toBe(true);
      expect(composedContains(document, child)).toBe(false);
    } finally {
      frame.remove();
    }
  });
  it('PLAT-H02: follows nested shadow hosts and named slots after reassignment', () => {
    const outer = document.createElement('div');
    const outerRoot = outer.attachShadow({ mode: 'open' });
    const inner = document.createElement('div');
    outerRoot.append(inner);
    const innerRoot = inner.attachShadow({ mode: 'open' });
    const left = document.createElement('slot');
    left.name = 'left';
    const right = document.createElement('slot');
    right.name = 'right';
    innerRoot.append(left, right);
    const child = document.createElement('span');
    child.slot = 'left';
    inner.append(child);
    expect(composedParent(child)).toBe(left);
    expect(composedContains(outer, child)).toBe(true);
    child.slot = 'right';
    expect(composedParent(child)).toBe(right);
    expect(composedContains(left, child)).toBe(false);
    expect(composedContains(right, child)).toBe(true);
    child.remove();
    expect(composedParent(child)).toBeNull();
    expect(composedContains(outer, child)).toBe(false);
  });
  it('PLAT-H03: handles fragments, detached roots and adoption between documents', () => {
    const fragment = document.createDocumentFragment();
    const text = document.createTextNode('content');
    fragment.append(text);
    expect(composedParent(fragment)).toBeNull();
    expect(composedContains(fragment, text)).toBe(true);
    const foreign = document.implementation.createHTMLDocument('detached');
    foreign.body.append(foreign.adoptNode(text));
    expect(resolvePlatformContext(foreign)).toEqual({ kind: 'server' });
    expect(composedContains(fragment, text)).toBe(false);
    expect(composedContains(foreign, text)).toBe(true);
    expect(composedContains(document, text)).toBe(false);
  });
});

describe('media query hardening', () => {
  it('ENV-H01: updates state before notifying and permits reentrant disposal', () => {
    const fixture = mediaFixture(true);
    withMediaQuery(() => {
      const changes: boolean[] = [];
      const handle: MediaQueryHandle = observeMediaQuery(
        window,
        '(min-width: 700px)',
        (matches) => {
          expect(handle.matches).toBe(matches);
          changes.push(matches);
          handle.dispose();
        },
      );
      expect(fixture.query).toHaveBeenCalledExactlyOnceWith('(min-width: 700px)');
      expect(handle.matches).toBe(true);
      expect(changes).toEqual([]);
      fixture.emit(false);
      fixture.emit(true);
      handle.dispose();
      expect(changes).toEqual([false]);
      expect(handle.matches).toBe(false);
      expect(handle.disposed).toBe(true);
      expect(fixture.remove).toHaveBeenCalledTimes(1);
    }, fixture.query);
  });
  it('ENV-H02: independently owns listeners and releases them through a scope', () => {
    const fixture = mediaFixture(false);
    withMediaQuery(() => {
      const scope = createResourceScope();
      const first = vi.fn<(matches: boolean) => void>();
      const second = vi.fn<(matches: boolean) => void>();
      const a = observeMediaQuery(window, '(min-width: 1px)', first);
      const b = observeMediaQuery(window, '(min-width: 1px)', second);
      scope.own(() => {
        a.dispose();
      });
      fixture.emit(true);
      scope.dispose();
      fixture.emit(false);
      fixture.emit(false);
      expect(a.disposed).toBe(true);
      expect(b.disposed).toBe(false);
      expect(first.mock.calls).toEqual([[true]]);
      expect(second.mock.calls).toEqual([[true], [false]]);
      b.dispose();
      expect(fixture.add).toHaveBeenCalledTimes(2);
      expect(fixture.remove).toHaveBeenCalledTimes(2);
      expect(fixture.remove.mock.calls).toEqual(fixture.add.mock.calls);
    }, fixture.query);
  });
  it('ENV-H03: balances 1,000 registrations and ignores events after disposal', () => {
    const fixture = mediaFixture(false);
    withMediaQuery(() => {
      const callback = vi.fn<(matches: boolean) => void>();
      for (let index = 0; index < 1000; index++) {
        const handle = observeMediaQuery(window, '(min-width: 1px)', callback);
        handle.dispose();
        handle.dispose();
      }
      fixture.emit(true);
      expect(fixture.add).toHaveBeenCalledTimes(1000);
      expect(fixture.remove).toHaveBeenCalledTimes(1000);
      expect(fixture.remove.mock.calls).toEqual(fixture.add.mock.calls);
      expect(callback).not.toHaveBeenCalled();
    }, fixture.query);
  });
});
