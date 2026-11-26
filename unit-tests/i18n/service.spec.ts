// @vitest-environment jsdom
import { TransferState } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { RiviniaI18n, customLoader, inlineLoader } from '../../projects/i18n/src/public-api';
import type { RiviniaI18nConfig } from '../../projects/i18n/src/public-api';
import { transferKey } from '../../projects/i18n/src/lib/environment/transfer';

type Id = 'en' | 'ar' | 'fr';
const languages = [
  { id: 'en', dir: 'ltr' },
  { id: 'ar', dir: 'rtl', locale: 'ar-EG' },
  { id: 'fr', dir: 'ltr' },
] as const;
function create(
  config: Partial<RiviniaI18nConfig<Id>> = {},
  browser = true,
  transfer = new TransferState(),
  request: Request | null = null,
): RiviniaI18n<Id> {
  return new RiviniaI18n<Id>(
    {
      languages,
      defaultLanguage: 'en',
      storageStrategy: 'none',
      syncDocumentLanguage: false,
      ...config,
    },
    document,
    browser,
    request,
    transfer,
  );
}
function deferred(): {
  readonly promise: Promise<unknown>;
  readonly resolve: (value: unknown) => void;
} {
  let resolve: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
describe('reactive language owner', () => {
  it('shares initialization and updates signals after validated load', async () => {
    const i18n = create({ loader: inlineLoader<Id>({ en: { 'app.title': 'Hello' } }) });
    const first = i18n.initialize();
    expect(i18n.initialize()).toBe(first);
    await first;
    expect(i18n.ready()).toBe(true);
    expect(i18n.translateSignal('app.title')()).toBe('Hello');
    i18n.dispose();
  });
  it('preserves atomic preload state and supersedes a pending switch on reselect', async () => {
    const pending = deferred();
    const i18n = create({
      loader: customLoader<Id>((id) =>
        id === 'ar' ? pending.promise : Promise.resolve({ 'app.title': 'Hello' }),
      ),
    });
    await i18n.initialize();
    const first = i18n.switchLanguage('ar');
    expect(i18n.currentLanguage()).toBe('en');
    expect(i18n.translate('app.title')).toBe('Hello');
    expect((await i18n.switchLanguage('en')).status).toBe('unchanged');
    expect((await first).status).toBe('superseded');
    pending.resolve({ 'app.title': 'مرحبا' });
    await i18n.loadTranslations('ar');
    expect(i18n.currentLanguage()).toBe('en');
    i18n.dispose();
  });
  it('does not display the old dictionary under instant target locale', async () => {
    const pending = deferred();
    const i18n = create({
      loader: customLoader<Id>((id) =>
        id === 'ar' ? pending.promise : Promise.resolve({ 'app.title': 'Hello' }),
      ),
    });
    await i18n.initialize();
    const switching = i18n.switchLanguage('ar', { strategy: 'instant' });
    expect(i18n.currentLanguage()).toBe('ar');
    expect(i18n.dir()).toBe('rtl');
    expect(i18n.translate('app.title')).toBe('app.title');
    pending.resolve({ 'app.title': 'مرحبا' });
    expect((await switching).status).toBe('switched');
    expect(i18n.translate('app.title')).toBe('مرحبا');
    i18n.dispose();
  });
  it('uses fallback message locale and preserves current on failed preload', async () => {
    const i18n = create({
      defaultLanguage: 'ar',
      fallbackLanguage: 'en',
      loader: inlineLoader<Id>({
        ar: {},
        en: { 'app.title': '{n, plural, one {one} other {other}}' },
      }),
    });
    await i18n.initialize();
    expect(i18n.translate('app.title', { n: 0 })).toBe('other');
    expect((await i18n.switchLanguage('fr')).status).toBe('failed');
    expect(i18n.currentLanguage()).toBe('ar');
    i18n.dispose();
  });
  it('settles a switch on disposal even if the loader ignores abort', async () => {
    const pending = deferred();
    const i18n = create({ loadOnInit: false, loader: customLoader<Id>(() => pending.promise) });
    const switching = i18n.switchLanguage('ar');
    i18n.dispose();
    expect((await switching).status).toBe('disposed');
    pending.resolve({ 'app.title': 'late' });
    expect(i18n.currentLanguage()).toBe('en');
  });
  it('consumes a scoped transferred dictionary without a fetch', async () => {
    const transfer = new TransferState();
    transfer.set(transferKey('app'), {
      version: 1,
      active: 'ar',
      dictionaries: [{ id: 'ar', dictionary: { 'app.title': 'مرحبا' } }],
    });
    let calls = 0;
    const i18n = create(
      {
        transferDictionaries: true,
        transferNamespace: 'app',
        loader: customLoader<Id>(() => {
          calls += 1;
          return Promise.resolve({});
        }),
      },
      true,
      transfer,
    );
    await i18n.initialize();
    expect(calls).toBe(0);
    expect(i18n.currentLanguage()).toBe('ar');
    expect(i18n.translate('app.title')).toBe('مرحبا');
    expect(transfer.hasKey(transferKey('app'))).toBe(false);
    i18n.dispose();
  });
  it('does not use a browser preference during transferred startup', async () => {
    const transfer = new TransferState();
    transfer.set(transferKey('app'), {
      version: 1,
      active: 'en',
      dictionaries: [{ id: 'en', dictionary: { 'app.title': 'Hello' } }],
    });
    const key = 'rivinia.test.language';
    localStorage.setItem(key, 'ar');
    const i18n = create(
      {
        transferDictionaries: true,
        transferNamespace: 'app',
        storageStrategy: 'local',
        storageKey: key,
        loader: inlineLoader<Id>({ ar: { 'app.title': 'مرحبا' } }),
      },
      true,
      transfer,
    );
    try {
      await i18n.initialize();
      expect(i18n.currentLanguage()).toBe('en');
      await i18n.reconcileBrowserPreference();
      expect(i18n.currentLanguage()).toBe('ar');
    } finally {
      i18n.dispose();
      localStorage.removeItem(key);
    }
  });
  it('reads server cookie without accessing client preferences', async () => {
    const i18n = create(
      {
        storageStrategy: 'cookie',
        storageKey: 'lang',
        loader: inlineLoader<Id>({ ar: { 'app.title': 'مرحبا' } }),
      },
      false,
      new TransferState(),
      new Request('https://example.test/', { headers: { cookie: 'lang=ar' } }),
    );
    await i18n.initialize();
    expect(i18n.currentLanguage()).toBe('ar');
    i18n.dispose();
  });
  it('publishes an active refresh without taking ownership of a newer switch', async () => {
    const refresh = deferred();
    const target = deferred();
    let englishLoads = 0;
    const i18n = create({
      loader: customLoader<Id>((id) => {
        if (id === 'ar') return target.promise;
        englishLoads += 1;
        return englishLoads === 1 ? Promise.resolve({ 'app.title': 'Before' }) : refresh.promise;
      }),
    });
    await i18n.initialize();
    const reloading = i18n.reload('en');
    const switching = i18n.switchLanguage('ar');
    refresh.resolve({ 'app.title': 'After' });
    expect((await reloading).status).toBe('loaded');
    expect(i18n.currentLanguage()).toBe('en');
    expect(i18n.translate('app.title')).toBe('After');
    expect(i18n.pendingLanguage()).toBe('ar');
    expect(i18n.loadingState()).toBe('loading');
    target.resolve(null);
    expect((await switching).status).toBe('failed');
    expect(i18n.translate('app.title')).toBe('After');
    expect(i18n.loadingState()).toBe('error');
    i18n.dispose();
  });
  it('publishes an instant target refresh after its original switch is superseded', async () => {
    const previous = deferred();
    const refreshed = deferred();
    let arabicLoads = 0;
    const i18n = create({
      loader: customLoader<Id>((id) => {
        if (id !== 'ar') return Promise.resolve({ 'app.title': 'English' });
        arabicLoads += 1;
        return arabicLoads === 1 ? previous.promise : refreshed.promise;
      }),
    });
    await i18n.initialize();
    const switching = i18n.switchLanguage('ar', { strategy: 'instant' });
    // Allow the original load to start before invalidating its generation.
    for (let turn = 0; turn < 10 && arabicLoads === 0; turn += 1) await Promise.resolve();
    expect(arabicLoads).toBe(1);
    const reloading = i18n.reload('ar');
    expect((await switching).status).toBe('superseded');
    refreshed.resolve({ 'app.title': 'مرحبا' });
    expect((await reloading).status).toBe('loaded');
    expect(i18n.currentLanguage()).toBe('ar');
    expect(i18n.translate('app.title')).toBe('مرحبا');
    previous.resolve({ 'app.title': 'Old' });
    i18n.dispose();
  });
  it('preserves a request-visible cookie during deferred browser startup without transfer', async () => {
    const key = 'rivinia.i09.cookie';
    document.cookie = `${key}=ar; Path=/`;
    const i18n = create({
      storageStrategy: 'cookie',
      storageKey: key,
      deferBrowserPreference: true,
      loader: inlineLoader<Id>({ ar: { 'app.title': 'مرحبا' } }),
    });
    try {
      await i18n.initialize();
      expect(i18n.currentLanguage()).toBe('ar');
      expect(i18n.translate('app.title')).toBe('مرحبا');
    } finally {
      i18n.dispose();
      document.cookie = `${key}=; Path=/; Max-Age=0`;
    }
  });
  it('settles missing-key reporting after a superseding fallback reload fails', async () => {
    const fallback = deferred();
    const refreshed = deferred();
    const reports: string[] = [];
    let fallbackLoads = 0;
    const i18n = create({
      fallbackLanguage: 'ar',
      onMissingKey: ({ key }) => {
        reports.push(key);
      },
      loader: customLoader<Id>((id) => {
        if (id !== 'ar') return Promise.resolve({});
        fallbackLoads += 1;
        return fallbackLoads === 1 ? fallback.promise : refreshed.promise;
      }),
    });
    const initialization = i18n.initialize();
    // Wait until the fallback load actually starts.
    for (let turn = 0; turn < 10 && fallbackLoads === 0; turn += 1) await Promise.resolve();
    expect(fallbackLoads).toBe(1);
    const reloading = i18n.reload('ar');
    await initialization;
    expect(i18n.translate('app.save')).toBe('app.save');
    await Promise.resolve();
    expect(reports).toEqual([]);
    refreshed.resolve(null);
    expect((await reloading).status).toBe('failed');
    expect(i18n.translate('app.save')).toBe('app.save');
    await Promise.resolve();
    expect(reports).toEqual(['app.save']);
    fallback.resolve({});
    i18n.dispose();
  });
});
