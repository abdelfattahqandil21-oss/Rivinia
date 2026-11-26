// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { observeMediaQuery } from '../../projects/core/src/public-api';

describe('media query observation', () => {
  it('reads initial state, emits distinct changes and removes the listener', () => {
    const target = new EventTarget();
    Object.defineProperty(target, 'matches', { value: false });
    const previous = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => target });
    try {
      const changes: boolean[] = [];
      const handle = observeMediaQuery(window, '(min-width: 600px)', (matches) => {
        changes.push(matches);
      });
      expect(handle.matches).toBe(false);
      const emit = (matches: boolean): void => {
        const event = new Event('change');
        Object.defineProperty(event, 'matches', { value: matches });
        target.dispatchEvent(event);
      };
      emit(true);
      emit(true);
      expect(handle.matches).toBe(true);
      expect(changes).toEqual([true]);
      handle.dispose();
      handle.dispose();
      emit(false);
      expect(handle.matches).toBe(true);
      expect(changes).toEqual([true]);
    } finally {
      if (previous === undefined) Reflect.deleteProperty(window, 'matchMedia');
      else Object.defineProperty(window, 'matchMedia', previous);
    }
  });
});
