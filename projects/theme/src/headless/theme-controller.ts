import { computed, signal, type Signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedThemeMode = Exclude<ThemeMode, 'system'>;
export interface ThemeConfig {
  readonly target?: 'document' | HTMLElement;
  readonly initialMode?: ThemeMode;
  readonly systemFallback?: ResolvedThemeMode;
  readonly storage?: 'local' | 'session' | 'none';
  readonly storageKey?: string;
}
const owners = new WeakMap<HTMLElement, symbol>();

function validateSystemFallback(value: unknown): ResolvedThemeMode {
  if (value !== 'light' && value !== 'dark') {
    throw new Error('Invalid system fallback.');
  }
  return value;
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** State belongs to this provider; CSS attribute ownership is explicit. */
export class RiviniaThemeController {
  private readonly selected: ReturnType<typeof signal<ThemeMode>>;
  private readonly system = signal<ResolvedThemeMode>('light');
  readonly mode: Signal<ThemeMode>;
  readonly resolvedMode: Signal<ResolvedThemeMode>;
  private readonly target: HTMLElement | undefined;
  private readonly owner = Symbol();
  private readonly view: (Window & typeof globalThis) | null;
  private readonly storageKind: NonNullable<ThemeConfig['storage']>;
  private readonly key: string;
  private readonly fallback: ResolvedThemeMode;
  private media: MediaQueryList | undefined;
  private listening = false;
  private reconciled = false;
  private explicit = false;
  private disposed = false;
  private revision = 0;

  constructor(
    private readonly document: Document,
    browser: boolean,
    config: ThemeConfig = {},
  ) {
    this.target = config.target === 'document' ? document.documentElement : config.target;
    this.view = browser ? document.defaultView : null;
    this.storageKind = config.storage ?? 'none';
    this.key = config.storageKey ?? 'rivinia.theme.mode';
    this.fallback = validateSystemFallback(config.systemFallback ?? 'light');
    if (this.target && this.target.ownerDocument !== document)
      throw new Error('Foreign theme target.');
    if (this.target && owners.has(this.target)) throw new Error('Theme target already owned.');
    if (!['local', 'session', 'none'].includes(this.storageKind) || !this.key.trim())
      throw new Error('Invalid theme storage.');
    if (config.initialMode !== undefined && !isThemeMode(config.initialMode))
      throw new Error('Invalid theme mode.');
    const existing = this.target?.getAttribute('data-rv-theme');
    this.selected = signal<ThemeMode>(
      config.initialMode ?? (isThemeMode(existing) ? existing : 'light'),
    );
    this.mode = this.selected.asReadonly();
    this.system.set(this.fallback);
    this.resolvedMode = computed(() => {
      const mode = this.mode();
      return mode === 'system' ? this.system() : mode;
    });
    if (this.target) owners.set(this.target, this.owner);
    this.reflect();
  }

  private reflect(): void {
    this.target?.setAttribute('data-rv-theme', this.mode());
  }

  private storage(): Storage | undefined {
    try {
      if (this.storageKind === 'local') return this.view?.localStorage;
      if (this.storageKind === 'session') return this.view?.sessionStorage;
    } catch {
      /* Storage is optional. */
    }
    return undefined;
  }

  private readonly onMedia = (event: MediaQueryListEvent): void => {
    if (!this.disposed && this.mode() === 'system')
      this.system.set(event.matches ? 'dark' : 'light');
  };
  private readonly onStorage = (event: StorageEvent): void => {
    if (
      this.disposed ||
      event.key !== this.key ||
      !event.storageArea ||
      event.storageArea !== this.storage()
    )
      return;
    if (isThemeMode(event.newValue)) {
      this.revision++;
      this.apply(event.newValue, false);
    }
  };
  private syncMedia(): void {
    if (this.media) {
      this.media.removeEventListener('change', this.onMedia);
      this.media = undefined;
    }
    if (!this.reconciled || this.disposed || this.mode() !== 'system' || !this.view) return;
    if (typeof this.view.matchMedia !== 'function') return;
    const media = this.view.matchMedia('(prefers-color-scheme: dark)');
    this.system.set(media.matches ? 'dark' : 'light');
    media.addEventListener('change', this.onMedia);
    this.media = media;
  }
  private apply(mode: ThemeMode, persist: boolean): void {
    this.selected.set(mode);
    this.reflect();
    this.syncMedia();
    if (persist) {
      try {
        this.storage()?.setItem(this.key, mode);
      } catch {
        /* Optional persistence. */
      }
    }
  }

  /** Call at an application-established hydration-safe point. Idempotent. */
  reconcileBrowserPreference(): void {
    if (this.disposed || this.reconciled || !this.view) return;
    this.reconciled = true;
    if (!this.explicit) {
      try {
        const stored = this.storage()?.getItem(this.key);
        if (isThemeMode(stored)) this.selected.set(stored);
      } catch {
        /* Keep initial mode. */
      }
      this.reflect();
    }
    this.syncMedia();
    if (this.storageKind !== 'none') {
      this.view.addEventListener('storage', this.onStorage);
      this.listening = true;
    }
  }

  /** True only for a live controller associated with this document. */
  canChangeModeIn(document: Document): boolean {
    return (
      !this.disposed &&
      this.document === document &&
      (this.target === undefined || this.target.ownerDocument === document)
    );
  }

  /** Reserve the latest intent. Returned commit is one-shot; stale commits return false. */
  prepareModeChange(mode: ThemeMode): () => boolean {
    if (!this.canChangeModeIn(this.document) || !isThemeMode(mode)) return () => false;
    const revision = ++this.revision;
    this.explicit = true;
    return () => {
      if (!this.canChangeModeIn(this.document) || revision !== this.revision) return false;
      this.revision++;
      this.apply(mode, true);
      return true;
    };
  }
  setMode(mode: ThemeMode): boolean {
    return this.prepareModeChange(mode)();
  }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.revision++;
    if (this.listening) this.view?.removeEventListener('storage', this.onStorage);
    this.syncMedia();
    if (this.target && owners.get(this.target) === this.owner) owners.delete(this.target);
    // Keep last reflected mode: releasing the owner does not reset appearance.
  }
}
