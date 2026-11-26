import type { LanguageLike } from './language-control.types';

export function resolveToggleTarget<L extends string>(
  languages: readonly LanguageLike<L>[],
  current: L | undefined,
): LanguageLike<L> | undefined {
  if (languages.length < 2 || !languages.some((item) => item.id === current)) return undefined;
  const ids = new Set(languages.map((item) => item.id));
  if (ids.size !== languages.length) return undefined;
  return languages.find((item) => item.id !== current);
}

export function resolveLanguageDisplayName(language: LanguageLike): string {
  if (language.displayName?.trim()) return language.displayName;
  const locale = language.locale ?? language.id;
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? language.id;
  } catch {
    return language.id;
  }
}
