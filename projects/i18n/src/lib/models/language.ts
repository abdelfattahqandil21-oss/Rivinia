export type Direction = 'ltr' | 'rtl';
export interface Language<L extends string = string> {
  readonly id: L;
  readonly displayName?: string;
  readonly dir: Direction;
  readonly locale?: string;
}
export interface LanguageInfo<L extends string = string> extends Language<L> {
  readonly locale: string;
}
export type SwitchStrategy = 'instant' | 'preload-first';
export interface LanguageConfiguration<L extends string> {
  readonly languages: readonly Language<L>[];
  readonly defaultLanguage?: NoInfer<L>;
  readonly fallbackLanguage?: NoInfer<L>;
}
export interface LanguageModel<L extends string> {
  readonly languages: readonly LanguageInfo<L>[];
  readonly defaultLanguage: L;
  readonly fallbackLanguage: L | undefined;
  find(id: string): LanguageInfo<L> | undefined;
  resolveStartup(stored: string | undefined, preferred: readonly string[]): L;
}
function isDirection(value: unknown): value is Direction {
  return value === 'ltr' || value === 'rtl';
}
export function createLanguageModel<const L extends string>(
  config: LanguageConfiguration<L>,
): LanguageModel<L> {
  const byId = new Map<string, LanguageInfo<L>>();
  const folded = new Set<string>();
  const locales = new Set<string>();
  for (const item of config.languages) {
    if (
      item.id.trim() !== item.id ||
      item.id === '' ||
      item.id === '.' ||
      item.id === '..' ||
      folded.has(item.id.toLowerCase())
    ) {
      throw new Error('Invalid or ambiguous language identity.');
    }
    if (!isDirection(item.dir)) throw new Error('Invalid language direction.');
    const locale = Intl.getCanonicalLocales(item.locale ?? item.id)[0];
    if (locale === undefined || locales.has(locale))
      throw new Error('Invalid or ambiguous language locale.');
    folded.add(item.id.toLowerCase());
    locales.add(locale);
    byId.set(
      item.id,
      Object.freeze({
        id: item.id,
        dir: item.dir,
        locale,
        ...(item.displayName === undefined ? {} : { displayName: item.displayName }),
      }),
    );
  }
  const languages = Object.freeze(Array.from(byId.values()));
  const defaultLanguage = config.defaultLanguage ?? languages[0]?.id;
  const fallbackLanguage = config.fallbackLanguage;
  if (defaultLanguage === undefined || !byId.has(defaultLanguage))
    throw new Error('Invalid default language.');
  if (fallbackLanguage !== undefined && !byId.has(fallbackLanguage))
    throw new Error('Invalid fallback language.');
  return {
    languages,
    defaultLanguage,
    fallbackLanguage,
    find: (id) => byId.get(id),
    resolveStartup(stored, preferred) {
      if (stored !== undefined) {
        const match = byId.get(stored);
        if (match !== undefined) return match.id;
      }
      for (const preference of preferred) {
        let locale: string | undefined;
        try {
          locale = Intl.getCanonicalLocales(preference)[0];
        } catch {
          continue;
        }
        if (locale === undefined) continue;
        const exact = languages.find((entry) => entry.locale === locale);
        if (exact !== undefined) return exact.id;
        const base = new Intl.Locale(locale).language;
        const match =
          languages.find((entry) => entry.locale === base) ??
          languages.find((entry) => new Intl.Locale(entry.locale).language === base);
        if (match !== undefined) return match.id;
      }
      return defaultLanguage;
    },
  };
}
