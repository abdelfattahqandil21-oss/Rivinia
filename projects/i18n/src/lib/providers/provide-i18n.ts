import {
  DOCUMENT,
  DestroyRef,
  inject,
  InjectionToken,
  makeEnvironmentProviders,
  PLATFORM_ID,
  provideAppInitializer,
  REQUEST,
  TransferState,
} from '@angular/core';
import type { EnvironmentProviders } from '@angular/core';
import { RiviniaI18n } from '../services/rivinia-i18n';
import type { RiviniaI18nConfig } from '../models/config';
import { normalizeDictionary } from '../messages/dictionary';
import { createLanguageModel } from '../models/language';

export interface RiviniaI18nDefinition<L extends string> {
  provide(): EnvironmentProviders;
  inject(): RiviniaI18n<L>;
}
/** Typed injection uses the exact token created by this definition. */
export function defineRiviniaI18n<const L extends string>(
  config: RiviniaI18nConfig<L>,
): RiviniaI18nDefinition<L> {
  const model = createLanguageModel(config);
  const seeds: Partial<Record<L, unknown>> = {};
  for (const { id } of model.languages) {
    if (config.translations !== undefined && Object.hasOwn(config.translations, id)) {
      Object.defineProperty(seeds, id, {
        value: normalizeDictionary(config.translations[id]),
        enumerable: true,
      });
    }
  }
  const snapshot: RiviniaI18nConfig<L> = {
    ...config,
    languages: model.languages,
    translations: Object.freeze(seeds),
  };
  const token = new InjectionToken<RiviniaI18n<L>>('RiviniaI18n definition');
  return {
    provide: () =>
      makeEnvironmentProviders([
        {
          provide: token,
          useFactory: () => {
            const owner = inject(DestroyRef);
            const service = new RiviniaI18n(
              snapshot,
              inject(DOCUMENT),
              inject(PLATFORM_ID) === 'browser',
              inject(REQUEST, { optional: true }),
              inject(TransferState),
            );
            owner.onDestroy(() => {
              service.dispose();
            });
            return service;
          },
        },
        { provide: RiviniaI18n, useExisting: token },
        provideAppInitializer(() => inject(token).initialize()),
      ]),
    inject: () => inject(token),
  };
}
export function provideRiviniaI18n<const L extends string>(
  config: RiviniaI18nConfig<L>,
): EnvironmentProviders {
  return defineRiviniaI18n(config).provide();
}
export function injectRiviniaI18n(): RiviniaI18n {
  return inject(RiviniaI18n);
}
