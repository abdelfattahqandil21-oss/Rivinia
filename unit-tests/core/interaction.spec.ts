// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  acquireScrollLock,
  focusFirstEligible,
  revealInScrollContainer,
  resolveClippingBounds,
} from '../../projects/core/src/public-api';
import type { ResourceHandle } from '../../projects/core/src/public-api';

const locks: ResourceHandle[] = [];
afterEach(() => {
  for (const lock of locks.splice(0).reverse()) lock.dispose();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  document.documentElement.removeAttribute('style');
});

function scrollFixture() {
  const container = document.createElement('div');
  const target = document.createElement('button');
  document.body.append(container);
  container.append(target);
  Object.defineProperties(container, {
    clientWidth: { value: 100 },
    clientHeight: { value: 80 },
    clientLeft: { value: 2 },
    clientTop: { value: 3 },
  });
  vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 104, 86));
  return { container, target };
}

describe('focus and scroll ownership', () => {
  it('skips disabled and out-of-scope candidates', () => {
    const { container, target } = scrollFixture();
    const disabled = document.createElement('button');
    const outside = document.createElement('button');
    disabled.disabled = true;
    container.prepend(disabled);
    document.body.append(outside);
    const focus = vi.spyOn(target, 'focus');
    expect(focusFirstEligible([outside, disabled, target], container)).toBe(target);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(target);
  });
  it('skips inert and detached candidates', () => {
    const { container, target } = scrollFixture();
    container.setAttribute('inert', '');
    const detached = document.createElement('button');
    expect(focusFirstEligible([target, detached])).toBeNull();
  });
  it('retains the shared lock and restores original priorities only on final release', () => {
    document.body.style.setProperty('overflow-y', 'scroll', 'important');
    const first = acquireScrollLock(document);
    const second = acquireScrollLock(document);
    locks.push(first, second);
    first.dispose();
    first.dispose();
    expect(document.body.style.overflowY).toBe('hidden');
    expect(document.documentElement.style.overflowX).toBe('hidden');
    second.dispose();
    expect(document.body.style.overflowY).toBe('scroll');
    expect(document.body.style.getPropertyPriority('overflow-y')).toBe('important');
    expect(document.documentElement.style.overflowX).toBe('');
  });
  it('requests nearest-edge scroll on only the supplied container', () => {
    const { container, target } = scrollFixture();
    const scroll = vi.fn();
    Object.defineProperty(container, 'scrollBy', { value: scroll });
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 95, 30, 20));
    revealInScrollContainer(container, target);
    expect(scroll).toHaveBeenCalledWith({ left: 18, top: 12, behavior: 'instant' });
  });
  it('does not scroll a visible item or an unrelated ancestor', () => {
    const { container, target } = scrollFixture();
    const scroll = vi.fn();
    Object.defineProperty(container, 'scrollBy', { value: scroll });
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 20, 20));
    revealInScrollContainer(container, target);
    expect(scroll).not.toHaveBeenCalled();
    const unrelated = document.createElement('div');
    document.body.append(unrelated);
    expect(() => {
      revealInScrollContainer(unrelated, target);
    }).toThrow();
  });
  it('intersects only the requested overflow axes of origin ancestors', () => {
    const { container, target } = scrollFixture();
    container.style.overflowX = 'hidden';
    container.style.overflowY = 'hidden';
    expect(resolveClippingBounds(target, { x: 0, y: 0, width: 200, height: 200 })).toEqual({
      x: 12,
      y: 23,
      width: 100,
      height: 80,
    });
  });
});
