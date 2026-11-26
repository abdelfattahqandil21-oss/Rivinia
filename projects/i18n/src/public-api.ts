export type {
  Direction,
  Language,
  LanguageInfo,
  LanguageConfiguration,
  SwitchStrategy,
} from './lib/models/language';
export type {
  RegisteredI18nKey,
  RiviniaI18nKeyRegistry,
  TranslateParams,
  Translation,
} from './lib/models/typed-keys';
export type { Dictionary, DictionaryLeaf } from './lib/messages/dictionary';
export { formatIcu } from './lib/messages/icu';
export type { IcuFormatOptions } from './lib/messages/icu';
export { RiviniaLoadError } from './lib/loaders/contracts';
export type {
  LoaderContext,
  TranslationLoader,
  LoaderDescriptor,
  LoadFailure,
} from './lib/loaders/contracts';
export {
  jsonLoader,
  httpLoader,
  remoteLoader,
  customLoader,
  inlineLoader,
} from './lib/loaders/factories';
export type {
  JsonLoaderOptions,
  HttpLoaderOptions,
  RemoteLoaderOptions,
} from './lib/loaders/factories';

export { RiviniaI18n } from './lib/services/rivinia-i18n';
export {
  defineRiviniaI18n,
  provideRiviniaI18n,
  injectRiviniaI18n,
} from './lib/providers/provide-i18n';
export type { RiviniaI18nDefinition } from './lib/providers/provide-i18n';
export { RiviniaTranslatePipe } from './lib/pipes/rv-translate.pipe';
export type {
  RiviniaI18nConfig,
  LanguageSwitchOptions,
  LanguageSwitchResult,
  LoadingState,
  MissingKeyEvent,
  MissingParamEvent,
} from './lib/models/config';
export type { StorageStrategy } from './lib/environment/environment';
export type { DictionaryLoadResult } from './lib/loaders/dictionary-store';
