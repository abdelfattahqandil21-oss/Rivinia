import { computed, signal } from '@angular/core';
import type { Signal, TransferState } from '@angular/core';
import { createLanguageModel } from '../models/language';
import type { LanguageInfo } from '../models/language';
import type {
  CommittedLanguage,
  LanguageSwitchOptions,
  LanguageSwitchResult,
  LoadingState,
  RiviniaI18nConfig,
} from '../models/config';
import type { RegisteredI18nKey, TranslateParams, Translation } from '../models/typed-keys';
import { createDictionaryStore } from '../loaders/dictionary-store';
import type { DictionaryLoadResult } from '../loaders/dictionary-store';
import { RiviniaLoadError } from '../loaders/contracts';
import { jsonLoader } from '../loaders/factories';
import { lookupDictionary } from '../messages/dictionary';
import type { Dictionary } from '../messages/dictionary';
import { formatIcu } from '../messages/icu';
import { loaderContext, readPreference, writePreference } from '../environment/environment';
import { consumeTransfer, transferKey } from '../environment/transfer';

const empty: Dictionary = Object.freeze({});
interface Intent<L extends string> {
  readonly id: L;
  readonly cancel: (status: 'superseded' | 'disposed') => void;
}

/** One instance per provider; no global dictionary or operation state. */
export class RiviniaI18n<L extends string = string> {
  private readonly model;
  private readonly store;
  private readonly committed;
  private readonly pending = signal<L | null>(null);
  private readonly loading = signal<LoadingState>('idle');
  private readonly error = signal<RiviniaLoadError | null>(null);
  private readonly initialized = signal(false);
  private readonly fallback = signal<Dictionary | undefined>(undefined);
  private readonly fallbackSettled = signal(false);
  private readonly activeSettled = signal(false);
  private readonly config: RiviniaI18nConfig<L>;
  private readonly namespace: string;
  private readonly key: string;
  private initialization: Promise<void> | undefined;
  private intent: Intent<L> | undefined;
  private revision = 0;
  private disposed = false;
  private reconcilePending: boolean;
  private readonly reports = new Set<string>();
  readonly currentLanguage;
  readonly currentLanguageInfo;
  readonly activeDictionary;
  readonly languages;
  readonly locale;
  readonly dir;
  readonly isRtl;
  readonly pendingLanguage = this.pending.asReadonly();
  readonly loadingState = this.loading.asReadonly();
  readonly loadingError = this.error.asReadonly();
  readonly ready = this.initialized.asReadonly();
  readonly isLoading = computed(() => this.loading() === 'loading');

  constructor(
    config: RiviniaI18nConfig<L>,
    private readonly document: Document,
    private readonly browser: boolean,
    private readonly request: Request | null,
    private readonly transfer: TransferState,
  ) {
    this.model = createLanguageModel(config);
    this.config = { ...config };
    this.namespace = config.transferNamespace ?? 'rivinia.i18n';
    this.key = config.storageKey ?? 'rivinia.i18n.language';
    if (!/^[a-zA-Z0-9_.-]+$/.test(this.namespace) || !/^[a-zA-Z0-9_.-]+$/.test(this.key))
      throw new Error('Invalid i18n namespace or storage key.');
    if (
      config.switchStrategy !== undefined &&
      !['instant', 'preload-first'].includes(config.switchStrategy)
    )
      throw new Error('Invalid switching strategy.');
    if (
      config.storageStrategy !== undefined &&
      !['local', 'session', 'cookie', 'none'].includes(config.storageStrategy)
    )
      throw new Error('Invalid storage strategy.');
    if (config.timeZone !== undefined) new Intl.DateTimeFormat('en', { timeZone: config.timeZone });
    const transferred =
      browser && config.transferDictionaries === true
        ? consumeTransfer(transfer, this.namespace, this.model)
        : undefined;
    this.reconcilePending =
      browser && (transferred !== undefined || config.deferBrowserPreference === true);
    const initial =
      transferred?.active ??
      this.model.resolveStartup(
        this.reconcilePending && config.storageStrategy !== 'cookie'
          ? undefined
          : this.preference(),
        this.reconcilePending ? [] : this.detected(),
      );
    this.store = createDictionaryStore(
      this.model.languages.map((item) => item.id),
      config.loader ?? jsonLoader(),
      loaderContext(document, browser, request),
      config.translations,
      transferred?.dictionaries,
    );
    this.committed = signal<CommittedLanguage<L>>({
      id: initial,
      dictionary: this.store.read(initial) ?? empty,
    });
    const fallback = this.model.fallbackLanguage;
    if (fallback !== undefined) this.fallback.set(this.store.read(fallback));
    this.currentLanguage = computed(() => this.committed().id);
    this.currentLanguageInfo = computed(() => this.info(this.currentLanguage()));
    this.activeDictionary = computed(() => this.committed().dictionary);
    this.languages = signal(this.model.languages).asReadonly();
    this.locale = computed(() => this.currentLanguageInfo().locale);
    this.dir = computed(() => this.currentLanguageInfo().dir);
    this.isRtl = computed(() => this.dir() === 'rtl');
    if (!browser && config.transferDictionaries === true) {
      transfer.onSerialize(transferKey(this.namespace), () =>
        this.disposed
          ? undefined
          : {
              version: 1,
              active: this.currentLanguage(),
              dictionaries: this.model.languages.flatMap(({ id }) => {
                const dictionary = this.store.read(id);
                return !this.store.isLoaded(id) || dictionary === undefined
                  ? []
                  : [{ id, dictionary }];
              }),
            },
      );
    }
  }

  private info(id: L): LanguageInfo<L> {
    const info = this.model.find(id);
    if (info === undefined) throw new Error('Unregistered language.');
    return info;
  }
  private preference(): string | undefined {
    return readPreference(
      this.document,
      this.browser,
      this.request,
      this.config.storageStrategy ?? 'local',
      this.key,
    );
  }
  private detected(): readonly string[] {
    return this.config.detectBrowserLanguage === true && this.browser
      ? (this.document.defaultView?.navigator.languages ?? [])
      : [];
  }
  private applyDocument(): void {
    if (this.disposed || this.config.syncDocumentLanguage === false) return;
    this.document.documentElement.lang = this.locale();
    this.document.documentElement.dir = this.dir();
  }
  private commit(id: L, dictionary: Dictionary, persist: boolean): void {
    this.committed.set({ id, dictionary });
    this.applyDocument();
    if (persist && this.browser && this.config.persist !== false)
      writePreference(this.document, this.config.storageStrategy ?? 'local', this.key, id);
  }
  private report(token: string, callback: () => void): void {
    if (this.disposed || this.reports.has(token) || this.reports.size >= 1024) return;
    this.reports.add(token);
    queueMicrotask(() => {
      if (!this.disposed) {
        try {
          callback();
        } catch {
          /* Reporting cannot change translation or loading outcomes. */
        }
      }
    });
  }
  private reportError(id: L, error: RiviniaLoadError): void {
    const callback = this.config.onLoadError;
    if (callback !== undefined)
      this.report(JSON.stringify(['load', id, error.reason, error.status]), () => {
        callback(id, error);
      });
  }
  private publishDictionary(id: L, result: DictionaryLoadResult): void {
    if (this.disposed) return;
    if (result.status === 'loaded' && this.store.read(id) === result.dictionary) {
      if (id === this.currentLanguage()) {
        this.committed.set({ id, dictionary: result.dictionary });
        this.activeSettled.set(true);
      }
      if (id === this.model.fallbackLanguage) {
        this.fallback.set(result.dictionary);
        this.fallbackSettled.set(true);
      }
    } else if (result.status === 'failed' && id === this.model.fallbackLanguage) {
      this.fallbackSettled.set(true);
    }
  }
  private async loadFallback(): Promise<void> {
    const id = this.model.fallbackLanguage;
    if (id === undefined) {
      this.fallbackSettled.set(true);
      return;
    }
    const result = await this.store.load(id);
    if (this.disposed) return;
    this.publishDictionary(id, result);
    if (result.status === 'failed') this.reportError(id, result.error);
  }
  initialize(): Promise<void> {
    if (this.initialization !== undefined) return this.initialization;
    if (this.disposed) return Promise.resolve();
    const revision = this.revision;
    const id = this.currentLanguage();
    this.applyDocument();
    this.initialization = (async () => {
      if (this.config.loadOnInit === false) {
        this.activeSettled.set(this.store.read(id) !== undefined);
        this.fallbackSettled.set(true);
        this.initialized.set(true);
        return;
      }
      if (this.revision === revision && this.intent === undefined) this.loading.set('loading');
      const [result] = await Promise.all([this.store.load(id), this.loadFallback()]);
      if (this.disposed) return;
      this.publishDictionary(id, result);
      if (this.revision === revision && this.intent === undefined) this.applyLoad(id, result);
      this.initialized.set(true);
    })();
    return this.initialization;
  }
  private applyLoad(id: L, result: DictionaryLoadResult): void {
    if (result.status === 'loaded') {
      if (this.store.read(id) === result.dictionary) this.commit(id, result.dictionary, false);
      this.activeSettled.set(true);
      this.loading.set('idle');
      this.error.set(null);
    } else if (result.status === 'failed') {
      this.activeSettled.set(this.store.read(id) !== undefined);
      this.loading.set('error');
      this.error.set(result.error);
      this.reportError(id, result.error);
    } else {
      this.loading.set('idle');
    }
  }
  switchLanguage(id: L, options: LanguageSwitchOptions = {}): Promise<LanguageSwitchResult<L>> {
    return this.switch(id, options, true);
  }
  private switch(
    id: L,
    options: LanguageSwitchOptions,
    persist: boolean,
  ): Promise<LanguageSwitchResult<L>> {
    if (this.disposed)
      return Promise.resolve({ status: 'disposed', requested: id, active: this.currentLanguage() });
    if (this.model.find(id) === undefined)
      return Promise.resolve({ status: 'invalid', requested: id, active: this.currentLanguage() });
    this.reconcilePending = false;
    const wasActive = this.currentLanguage() === id;
    const previous = this.intent;
    this.revision += 1;
    previous?.cancel('superseded');
    let cancel: Intent<L>['cancel'] = () => undefined;
    const cancelled = new Promise<LanguageSwitchResult<L>>((resolve) => {
      cancel = (status) => {
        resolve({ status, requested: id, active: this.currentLanguage() });
      };
    });
    const intent = { id, cancel };
    this.intent = intent;
    this.pending.set(id);
    this.loading.set('loading');
    this.error.set(null);
    const strategy = options.strategy ?? this.config.switchStrategy ?? 'preload-first';
    if (strategy === 'instant' && !wasActive) {
      this.commit(id, this.store.read(id) ?? empty, false);
      this.activeSettled.set(false);
    }
    const execute = async (): Promise<LanguageSwitchResult<L>> => {
      const result = await this.store.load(id);
      if (this.disposed || this.intent !== intent)
        return {
          status: this.disposed ? 'disposed' : 'superseded',
          requested: id,
          active: this.currentLanguage(),
        };
      this.intent = undefined;
      this.pending.set(null);
      this.publishDictionary(id, result);
      if (result.status === 'loaded' && this.store.read(id) === result.dictionary) {
        this.commit(id, result.dictionary, persist);
        this.activeSettled.set(true);
        this.loading.set('idle');
        this.error.set(null);
        return { status: wasActive ? 'unchanged' : 'switched', requested: id, active: id };
      }
      if (result.status === 'failed') {
        this.loading.set('error');
        this.error.set(result.error);
        this.reportError(id, result.error);
        return {
          status: 'failed',
          requested: id,
          active: this.currentLanguage(),
          error: result.error,
        };
      }
      this.loading.set('idle');
      return {
        status: result.status === 'disposed' ? 'disposed' : 'superseded',
        requested: id,
        active: this.currentLanguage(),
      };
    };
    return Promise.race([execute(), cancelled]);
  }
  /** Call only after the application has established its hydration-safe point. */
  reconcileBrowserPreference(): Promise<LanguageSwitchResult<L>> {
    if (!this.reconcilePending || this.disposed)
      return Promise.resolve({
        status: this.disposed ? 'disposed' : 'unchanged',
        requested: this.currentLanguage(),
        active: this.currentLanguage(),
      });
    this.reconcilePending = false;
    const stored = this.preference();
    const match = stored === undefined ? undefined : this.model.find(stored);
    const detected = this.detected();
    if (match === undefined && detected.length === 0)
      return Promise.resolve({
        status: 'unchanged',
        requested: this.currentLanguage(),
        active: this.currentLanguage(),
      });
    const target = match?.id ?? this.model.resolveStartup(undefined, detected);
    return this.switch(target, { strategy: 'preload-first' }, false);
  }
  async loadTranslations(id: L): Promise<DictionaryLoadResult> {
    const result = await this.store.load(id);
    this.publishDictionary(id, result);
    if (!this.disposed && result.status === 'loaded' && this.store.read(id) === result.dictionary) {
      if (id === this.currentLanguage() && this.intent === undefined) this.applyLoad(id, result);
    }
    if (!this.disposed && result.status === 'failed') this.reportError(id, result.error);
    return result;
  }
  async reload(id: L = this.currentLanguage()): Promise<DictionaryLoadResult> {
    const revision = this.revision;
    const result = await this.store.reload(id);
    this.publishDictionary(id, result);
    if (
      !this.disposed &&
      (result.status !== 'loaded' || this.store.read(id) === result.dictionary)
    ) {
      if (this.revision === revision && id === this.currentLanguage() && this.intent === undefined)
        this.applyLoad(id, result);
      else if (result.status === 'failed') this.reportError(id, result.error);
    }
    return result;
  }
  getLanguageInfo(id: string): LanguageInfo<L> | undefined {
    return this.model.find(id);
  }
  translate(key: RegisteredI18nKey | Partial<Translation<L>>, params?: TranslateParams): string;
  translate(key: RegisteredI18nKey, defaultValue: string, params?: TranslateParams): string;
  translate(
    key: RegisteredI18nKey | Partial<Translation<L>>,
    value: TranslateParams | string = {},
    params: TranslateParams = {},
  ): string {
    const state = this.committed();
    const fallbackId = this.model.fallbackLanguage;
    const fallbackDictionary = this.fallback();
    const args = typeof value === 'string' ? params : value;
    let source = state.id;
    let message: string | number | boolean | undefined;
    if (typeof key === 'string') {
      message = lookupDictionary(state.dictionary, key);
      if (message === undefined && fallbackId !== undefined && fallbackDictionary !== undefined) {
        message = lookupDictionary(fallbackDictionary, key);
        if (message !== undefined) source = fallbackId;
      }
      if (message === undefined) {
        if (typeof value === 'string') message = value;
        else {
          const callback = this.config.onMissingKey;
          if (callback !== undefined && this.activeSettled() && this.fallbackSettled())
            this.report(JSON.stringify(['key', state.id, key]), () => {
              callback({ language: state.id, key });
            });
          return key;
        }
      }
    } else {
      if (Object.hasOwn(key, source)) message = key[source];
      if (message === undefined && fallbackId !== undefined && Object.hasOwn(key, fallbackId)) {
        message = key[fallbackId];
        source = fallbackId;
      }
      if (message === undefined)
        for (const item of this.model.languages) {
          if (Object.hasOwn(key, item.id) && key[item.id] !== undefined) {
            message = key[item.id];
            source = item.id;
            break;
          }
        }
      if (message === undefined) return '';
    }
    const callback = this.config.onMissingParam;
    const language = source;
    return formatIcu(String(message), args, this.info(language).locale, {
      ...(this.config.timeZone === undefined ? {} : { timeZone: this.config.timeZone }),
      ...(callback === undefined || typeof key !== 'string'
        ? {}
        : {
            onMissingParam: (parameter: string) => {
              this.report(JSON.stringify(['param', language, key, parameter]), () => {
                callback({ language, key, parameter });
              });
            },
          }),
    });
  }
  translateSignal(
    key: RegisteredI18nKey,
    params?: TranslateParams | (() => TranslateParams),
  ): Signal<string> {
    return computed(() => this.translate(key, typeof params === 'function' ? params() : params));
  }
  formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(this.locale(), options).format(value);
  }
  formatDate(value: Date | number, options?: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.locale(), {
      ...(this.config.timeZone === undefined ? {} : { timeZone: this.config.timeZone }),
      ...options,
    }).format(value);
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.intent?.cancel('disposed');
    this.intent = undefined;
    this.pending.set(null);
    this.loading.set('idle');
    this.store.dispose();
    this.reports.clear();
    this.committed.set({ id: this.currentLanguage(), dictionary: empty });
    this.fallback.set(undefined);
    if (!this.browser && this.config.transferDictionaries === true)
      this.transfer.remove(transferKey(this.namespace));
  }
}
