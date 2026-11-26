/** Augment this interface in the consumer to narrow translation keys. */
export interface RiviniaI18nKeyRegistry {
  readonly __riviniaI18nRegistry?: never;
}
export type RegisteredI18nKey = RiviniaI18nKeyRegistry extends {
  readonly keys: infer K extends string;
}
  ? K
  : string;
export type TranslateParams = Readonly<Record<string, string | number | boolean | Date>>;
export type Translation<L extends string> = Readonly<Record<L, string>>;
