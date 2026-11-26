// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { RiviniaThemeController } from '../../projects/theme/src/headless/theme-controller';
import { RiviniaThemeMotion } from '../../projects/theme/src/motion/theme-motion';

it('uses immediate commit without a browser and refuses disposed motion', async () => {
  const controller = new RiviniaThemeController(document, false);
  const motion = new RiviniaThemeMotion(document, false);
  expect(await motion.run(controller, 'dark')).toBe('applied');
  expect(controller.mode()).toBe('dark');
  motion.dispose();
  expect(await motion.run(controller, 'light')).toBe('disposed');
  expect(controller.mode()).toBe('dark');
  controller.dispose();
});

it('rejects a foreign document controller without committing its mode', async () => {
  const foreign = document.implementation.createHTMLDocument('foreign');
  const controller = new RiviniaThemeController(foreign, false, { target: 'document' });
  const motion = new RiviniaThemeMotion(document, false);
  try {
    expect(await motion.run(controller, 'dark')).toBe('failed');
    expect(controller.mode()).toBe('light');
    expect(foreign.documentElement.getAttribute('data-rv-theme')).toBe('light');
  } finally {
    motion.dispose();
    controller.dispose();
  }
});

it('rejects a disposed controller without committing', async () => {
  const controller = new RiviniaThemeController(document, false);
  controller.dispose();
  const motion = new RiviniaThemeMotion(document, false);
  try {
    expect(await motion.run(controller, 'dark')).toBe('failed');
    expect(controller.mode()).toBe('light');
  } finally {
    motion.dispose();
  }
});
