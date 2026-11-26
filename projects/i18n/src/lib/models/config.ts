import type { LanguageConfiguration, SwitchStrategy } from './language';
import type { LoaderDescriptor, RiviniaLoadError } from '../loaders/contracts';
import type { Dictionary } from '../messages/dictionary';
import type { StorageStrategy } from '../environment/environment';

export type LoadingState = 'idle' | 'loading' | 'error';
export interface LanguageSwitchOptions {
  readonly strategy?: SwitchStrategy;
}
export type LanguageSwitchResult<L extends string> =
  | {
      readonly status: 'switched' | 'unchanged' | 'superseded' | 'invalid' | 'disposed';
      readonly requested: L;
      readonly active: L;
    }
  | {
      readonly status: 'failed';
      readonly requested: L;
      readonly active: L;
      readonly error: RiviniaLoadError;
    };
export interface MissingKeyEvent<L extends string> {
  readonly language: L;
  readonly key: string;
}
export interface MissingParamEvent<L extends string> extends MissingKeyEvent<L> {
  readonly parameter: string;
}
export interface RiviniaI18nConfig<L extends string = string> extends LanguageConfiguration<L> {
  readonly loader?: LoaderDescriptor<L>;
  readonly translations?: Readonly<Partial<Record<L, unknown>>>;
  readonly switchStrategy?: SwitchStrategy;
  readonly loadOnInit?: boolean;
  readonly detectBrowserLanguage?: boolean;
  readonly persist?: boolean;
  readonly storageStrategy?: StorageStrategy;
  readonly storageKey?: string;
  readonly syncDocumentLanguage?: boolean;
  readonly transferNamespace?: string;
  /** Explicit opt-in: dictionaries must be safe to serialize into HTML. */
  readonly transferDictionaries?: boolean;
  /** For SSR without dictionary transfer: defer browser-only preference until reconciliation. */
  readonly deferBrowserPreference?: boolean;
  readonly timeZone?: string;
  readonly onLoadError?: (language: L, error: RiviniaLoadError) => void;
  readonly onMissingKey?: (event: MissingKeyEvent<L>) => void;
  readonly onMissingParam?: (event: MissingParamEvent<L>) => void;
}
export interface CommittedLanguage<L extends string> {
  readonly id: L;
  readonly dictionary: Dictionary;
}
