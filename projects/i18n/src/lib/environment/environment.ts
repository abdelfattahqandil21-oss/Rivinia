import type { LoaderContext } from '../loaders/contracts';
export type StorageStrategy = 'local' | 'session' | 'cookie' | 'none';

export function loaderContext(
  document: Document,
  browser: boolean,
  request: Request | null,
): LoaderContext {
  let baseUrl: string | undefined;
  try {
    const base = browser
      ? document.baseURI
      : request === null
        ? undefined
        : new URL(document.querySelector('base')?.getAttribute('href') ?? '/', request.url).href;
    if (base !== undefined) {
      const url = new URL(base);
      if (url.protocol === 'http:' || url.protocol === 'https:') baseUrl = url.href;
    }
  } catch {
    /* A relative network loader will report a recoverable configuration failure. */
  }
  const fetcher = browser ? document.defaultView?.fetch.bind(document.defaultView) : undefined;
  return {
    platform: browser ? 'browser' : 'server',
    ...(baseUrl === undefined ? {} : { baseUrl }),
    ...(fetcher === undefined ? {} : { fetch: fetcher }),
  };
}

function readCookie(header: string, key: string): string | undefined {
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0 || part.slice(0, index).trim() !== key) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function readPreference(
  document: Document,
  browser: boolean,
  request: Request | null,
  strategy: StorageStrategy,
  key: string,
): string | undefined {
  try {
    if (strategy === 'cookie')
      return readCookie(browser ? document.cookie : (request?.headers.get('cookie') ?? ''), key);
    if (!browser || strategy === 'none') return undefined;
    const view = document.defaultView;
    return (
      (strategy === 'local' ? view?.localStorage : view?.sessionStorage)?.getItem(key) ?? undefined
    );
  } catch {
    return undefined;
  }
}

export function writePreference(
  document: Document,
  strategy: StorageStrategy,
  key: string,
  language: string,
): void {
  try {
    if (strategy === 'cookie') {
      const secure = document.defaultView?.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${key}=${encodeURIComponent(language)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    } else if (strategy !== 'none') {
      const view = document.defaultView;
      (strategy === 'local' ? view?.localStorage : view?.sessionStorage)?.setItem(key, language);
    }
  } catch {
    /* Persistence is best effort; the committed language remains valid. */
  }
}
