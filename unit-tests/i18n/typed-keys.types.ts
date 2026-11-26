import type { RegisteredI18nKey } from '../../projects/i18n/src/public-api';

declare module '../../projects/i18n/src/lib/models/typed-keys' {
  interface RiviniaI18nKeyRegistry {
    readonly keys: 'app.title' | 'app.save';
  }
}
export const validKey: RegisteredI18nKey = 'app.title';
// @ts-expect-error The augmented registry rejects an unregistered key.
export const invalidKey: RegisteredI18nKey = 'app.titel';
