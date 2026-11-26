import {
  DOCUMENT,
  DestroyRef,
  PLATFORM_ID,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
  type EnvironmentProviders,
} from '@angular/core';
import { RiviniaThemeController, type ThemeConfig } from './theme-controller';

export function provideRiviniaTheme(config: ThemeConfig = {}): EnvironmentProviders {
  const snapshot = { ...config };
  return makeEnvironmentProviders([
    {
      provide: RiviniaThemeController,
      useFactory: () => {
        const controller = new RiviniaThemeController(
          inject(DOCUMENT),
          inject(PLATFORM_ID) === 'browser',
          snapshot,
        );
        inject(DestroyRef).onDestroy(() => {
          controller.dispose();
        });
        return controller;
      },
    },
    provideAppInitializer(() => {
      inject(RiviniaThemeController);
    }),
  ]);
}
