// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { RiviniaThemeController } from '../../projects/theme/src/headless/theme-controller';

describe('theme owner lifecycle', () => {
  it('reflects only an explicit scope and preserves document direction', () => {
    const target = document.createElement('section');
    target.setAttribute('dir', 'rtl');
    const controller = new RiviniaThemeController(document, false, { target, initialMode: 'dark' });
    expect(target.getAttribute('data-rv-theme')).toBe('dark');
    expect(target.getAttribute('dir')).toBe('rtl');
    controller.dispose();
    expect(controller.setMode('light')).toBe(false);
    expect(target.getAttribute('data-rv-theme')).toBe('dark');
  });
  it('rejects duplicate ownership and permits acquisition after disposal', () => {
    const target = document.createElement('section');
    const controller = new RiviniaThemeController(document, false, { target });
    expect(() => new RiviniaThemeController(document, false, { target })).toThrow();
    controller.dispose();
    const next = new RiviniaThemeController(document, false, { target });
    next.dispose();
  });
  it('supersedes deferred intent with newer direct selection', () => {
    const controller = new RiviniaThemeController(document, false);
    const commit = controller.prepareModeChange('dark');
    expect(controller.setMode('light')).toBe(true);
    expect(commit()).toBe(false);
    expect(controller.mode()).toBe('light');
    controller.dispose();
  });
  it('uses a configured system fallback before browser reconciliation', () => {
    const controller = new RiviniaThemeController(document, false, {
      initialMode: 'system',
      systemFallback: 'dark',
    });
    expect(controller.mode()).toBe('system');
    expect(controller.resolvedMode()).toBe('dark');
    controller.reconcileBrowserPreference();
    expect(controller.resolvedMode()).toBe('dark');
    controller.dispose();
  });
  it('does not restore stored preference over an explicit intent', () => {
    const key = 'rv-theme-test';
    localStorage.setItem(key, 'dark');
    const controller = new RiviniaThemeController(document, true, {
      storage: 'local',
      storageKey: key,
    });
    try {
      controller.setMode('light');
      localStorage.setItem(key, 'dark');
      controller.reconcileBrowserPreference();
      expect(controller.mode()).toBe('light');
    } finally {
      controller.dispose();
      localStorage.removeItem(key);
    }
  });
});
