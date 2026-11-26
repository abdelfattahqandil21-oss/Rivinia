import type { LanguageSwitchOptions, LanguageSwitchResult } from '@rivinia/i18n';

export interface LanguageLike<L extends string = string> {
  readonly id: L;
  readonly displayName?: string;
  readonly dir?: 'ltr' | 'rtl';
  readonly locale?: string;
}

/** Structural, read-only view of a language owner; no service instance is injected. */
export interface RiviniaLanguageManager<L extends string = string> {
  readonly languages: () => readonly LanguageLike<L>[];
  readonly currentLanguage: () => L;
  readonly isLoading: () => boolean;
  switchLanguage(id: L, options?: LanguageSwitchOptions): Promise<LanguageSwitchResult<L>>;
}

export interface LanguageTriggerContext {
  readonly $implicit: LanguageLike;
  readonly busy: boolean;
}
