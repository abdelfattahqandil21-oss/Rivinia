import { describe, expect, it, vi } from 'vitest';
import { createDictionaryStore } from '../../projects/i18n/src/lib/loaders/dictionary-store';
import {
  customLoader,
  inlineLoader,
  jsonLoader,
  httpLoader,
  remoteLoader,
} from '../../projects/i18n/src/public-api';
import type { LoaderContext } from '../../projects/i18n/src/public-api';
const context: LoaderContext = { platform: 'server' };
function deferred<T>() {
  let complete: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    complete = resolve;
  });
  return {
    promise,
    resolve: (value: T): void => {
      complete?.(value);
    },
  };
}
describe('dictionary store', () => {
  it('deduplicates shared work and publishes validated data', async () => {
    const load = vi.fn(() => Promise.resolve({ title: 'Hello' }));
    const store = createDictionaryStore(['en'], customLoader(load), context);
    const first = store.load('en');
    expect(store.load('en')).toBe(first);
    expect(await first).toEqual({ status: 'loaded', dictionary: { title: 'Hello' } });
    expect(load).toHaveBeenCalledTimes(1);
    expect(store.read('en')).toEqual({ title: 'Hello' });
    store.dispose();
  });
  it('reload supersedes an uncooperative fetch and preserves the latest result', async () => {
    const first = deferred<unknown>();
    const second = deferred<unknown>();
    const entered = deferred<AbortSignal>();
    let calls = 0;
    const store = createDictionaryStore(
      ['en'],
      customLoader((_language, _context, signal) => {
        calls += 1;
        if (calls === 1) {
          entered.resolve(signal);
          return first.promise;
        }
        return second.promise;
      }),
      context,
      { en: { title: 'seed' } },
    );
    const stale = store.load('en');
    const signal = await entered.promise;
    const latest = store.reload('en');
    expect(signal.aborted).toBe(true);
    expect(await stale).toEqual({ status: 'superseded' });
    expect(store.read('en')).toEqual({ title: 'seed' });
    second.resolve({ title: 'new' });
    expect((await latest).status).toBe('loaded');
    first.resolve({ title: 'stale' });
    await first.promise;
    expect(store.read('en')).toEqual({ title: 'new' });
    store.dispose();
  });
  it('retains a valid snapshot on malformed refresh', async () => {
    let valid = true;
    const store = createDictionaryStore(
      ['en'],
      customLoader(() => Promise.resolve(valid ? { title: 'valid' } : { title: [] })),
      context,
    );
    expect((await store.load('en')).status).toBe('loaded');
    valid = false;
    expect((await store.reload('en')).status).toBe('failed');
    expect(store.read('en')).toEqual({ title: 'valid' });
    store.dispose();
  });
  it('retries descriptor resolution after failure', async () => {
    let attempts = 0;
    const store = createDictionaryStore(
      ['en'],
      {
        resolve() {
          attempts += 1;
          if (attempts === 1) return Promise.reject(new Error('private error'));
          return Promise.resolve({ load: () => Promise.resolve({ ok: true }) });
        },
      },
      context,
    );
    expect((await store.load('en')).status).toBe('failed');
    expect((await store.load('en')).status).toBe('loaded');
    store.dispose();
  });
  it('settles pending callers on disposal and ignores late completion', async () => {
    const result = deferred<unknown>();
    const entered = deferred<AbortSignal>();
    const store = createDictionaryStore(
      ['en'],
      customLoader((_language, _context, signal) => {
        entered.resolve(signal);
        return result.promise;
      }),
      context,
    );
    const pending = store.load('en');
    const signal = await entered.promise;
    store.dispose();
    expect(signal.aborted).toBe(true);
    expect(await pending).toEqual({ status: 'disposed' });
    result.resolve({ title: 'late' });
    await result.promise;
    expect(store.read('en')).toBeUndefined();
    expect(await store.load('en')).toEqual({ status: 'disposed' });
  });
});
describe('loader adapters', () => {
  it('resolves relative JSON, HTTP and remote URLs against the supplied base', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(new Response('{"title":"ok"}')),
    );
    const browser: LoaderContext = {
      platform: 'browser',
      baseUrl: 'https://example.test/app/',
      fetch,
    };
    const signal = new AbortController().signal;
    for (const descriptor of [
      jsonLoader(),
      httpLoader({ endpoint: 'api' }),
      remoteLoader({ url: () => 'remote/en' }),
    ]) {
      const loader = await descriptor.resolve(browser);
      expect(await loader.load('en', browser, signal)).toEqual({ title: 'ok' });
    }
    expect(
      fetch.mock.calls.map(([url]) =>
        typeof url === 'string' ? url : url instanceof URL ? url.href : url.url,
      ),
    ).toEqual([
      'https://example.test/app/i18n/en.json',
      'https://example.test/app/api/en',
      'https://example.test/app/remote/en',
    ]);
  });
  it('does not require network for inline dictionaries', async () => {
    const store = createDictionaryStore(['en'], inlineLoader({ en: { title: 'ok' } }), context);
    expect((await store.load('en')).status).toBe('loaded');
    store.dispose();
  });
  it('rejects relative server URLs without a base', async () => {
    const store = createDictionaryStore(['en'], jsonLoader(), context);
    const result = await store.load('en');
    expect(result.status).toBe('failed');
    if (result.status === 'failed') expect(result.error.reason).toBe('configuration');
    store.dispose();
  });
});
