import { normalizeDictionary } from '../messages/dictionary';
import { RiviniaLoadError } from './contracts';
import type { LoaderDescriptor, TranslationLoader } from './contracts';
import { fetchDictionary, languageSegment } from './network';
export interface JsonLoaderOptions {
  readonly path?: string;
}
export interface HttpLoaderOptions {
  readonly endpoint: string;
  readonly buildUrl?: (language: string) => string;
  readonly headers?: Readonly<Record<string, string>>;
}
export interface RemoteLoaderOptions {
  readonly url: (language: string) => string;
  readonly headers?: Readonly<Record<string, string>>;
}
export function customLoader<L extends string = string>(
  load: TranslationLoader<L>['load'],
): LoaderDescriptor<L> {
  return { resolve: () => Promise.resolve({ load }) };
}
export function jsonLoader(options: JsonLoaderOptions = {}): LoaderDescriptor {
  const path = (options.path ?? 'i18n').replace(/\/+$/, '');
  return customLoader((language, context, signal) =>
    fetchDictionary(language, `${path}/${languageSegment(language)}.json`, context, signal),
  );
}
export function httpLoader(options: HttpLoaderOptions): LoaderDescriptor {
  const endpoint = options.endpoint.replace(/\/+$/, '');
  const buildUrl = options.buildUrl;
  const headers = { ...options.headers };
  return customLoader((language, context, signal) =>
    fetchDictionary(
      language,
      buildUrl?.(language) ?? `${endpoint}/${languageSegment(language)}`,
      context,
      signal,
      { headers },
    ),
  );
}
export function remoteLoader(options: RemoteLoaderOptions): LoaderDescriptor {
  const url = options.url;
  const headers = { ...options.headers };
  return customLoader((language, context, signal) =>
    fetchDictionary(language, url(language), context, signal, { headers }),
  );
}
export function inlineLoader<L extends string>(
  dictionaries: Readonly<Partial<Record<L, unknown>>>,
): LoaderDescriptor<L> {
  const cache = new Map<string, ReturnType<typeof normalizeDictionary>>();
  for (const [language, value] of Object.entries(dictionaries))
    cache.set(language, normalizeDictionary(value));
  return customLoader((language) => {
    const dictionary = cache.get(language);
    return dictionary === undefined
      ? Promise.reject(new RiviniaLoadError(language, 'configuration'))
      : Promise.resolve(dictionary);
  });
}
