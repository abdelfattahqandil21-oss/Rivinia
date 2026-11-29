// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { observeMediaQuery } from '../../projects/core/src/public-api';

function withMediaTarget(run: (target: EventTarget) => void): void {
  const target = new EventTarget();
  Object.defineProperty(target, 'matches', { value: false });
  const previous = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => target });
  try {
    run(target);
  } finally {
    if (previous === undefined) Reflect.deleteProperty(window, 'matchMedia');
    else Object.defineProperty(window, 'matchMedia', previous);
  }
}

function emit(target: EventTarget, matches: boolean): void {
  const event = new Event('change');
  Object.defineProperty(event, 'matches', { value: matches });
  target.dispatchEvent(event);
}

describe('media query retirement regression', () => {
  it('ENV-RET-01: retires before removal and preserves the last match', () => {
    withMediaTarget((target) => {
      const callback = vi.fn<(matches: boolean) => void>();
      const originalRemove = target.removeEventListener.bind(target);
      const handle = observeMediaQuery(window, '(min-width: 500px)', callback);
      const remove = vi.spyOn(target, 'removeEventListener').mockImplementation((...args) => {
        expect(handle.disposed).toBe(true);
        emit(target, false);
        handle.dispose();
        originalRemove(...args);
      });
      emit(target, true);
      handle.dispose();
      handle.dispose();
      emit(target, false);
      expect(remove).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledExactlyOnceWith(true);
      expect(handle.matches).toBe(true);
      expect(handle.disposed).toBe(true);
    });
  });

  it('ENV-RET-02: remains retired when native listener removal throws', () => {
    withMediaTarget((target) => {
      const callback = vi.fn<(matches: boolean) => void>();
      const failure = new Error('remove failed');
      const handle = observeMediaQuery(window, '(min-width: 500px)', callback);
      const remove = vi.spyOn(target, 'removeEventListener').mockImplementation(() => {
        throw failure;
      });
      emit(target, true);
      expect(() => {
        handle.dispose();
      }).toThrow(failure);
      expect(handle.disposed).toBe(true);
      emit(target, false);
      handle.dispose();
      expect(remove).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledExactlyOnceWith(true);
      expect(handle.matches).toBe(true);
    });
  });
});
