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
