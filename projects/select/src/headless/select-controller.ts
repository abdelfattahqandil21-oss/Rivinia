import { computed, signal } from '@angular/core';
import { RiviniaSelection, RiviniaListboxSession } from '@rivinia/select';
import type { RiviniaSelectOption, RiviniaSelectedOption } from '@rivinia/select';
import type { CollectionKey, NavigationDirection } from '@rivinia/core';

export type SelectMode = 'single' | 'multiple';
export type SelectValue<T> = T | readonly T[] | null;
export type SelectCommitMode = 'immediate' | 'apply';
export type SelectSearchMode = 'local' | 'external' | 'none';
export interface SelectControllerOptions<T> {
  readonly mode: SelectMode;
  readonly commitMode?: SelectCommitMode;
  readonly keyOf: (value: T) => CollectionKey;
  readonly onCommit: (value: SelectValue<T>) => void;
  readonly onQuery?: (query: string) => void;
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}|ـ/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .toLowerCase();
}

/** One independently owned interaction and committed selection. No DOM or HTTP. */
export class RiviniaSelectController<T> {
  private readonly engine: RiviniaSelection<CollectionKey, T>;
  private readonly queryState = signal('');
  private readonly searchModeState = signal<SelectSearchMode>('none');
  private readonly awaitingExternal = signal(false);
  private readonly readonlyState = signal(false);
  private readonly openState = signal(false);
  private readonly session: RiviniaListboxSession<CollectionKey, T>;
  readonly query = this.queryState.asReadonly();
  readonly opened = this.openState.asReadonly();
  readonly readonly = this.readonlyState.asReadonly();
  readonly options = computed(() => this.engine.snapshot().options);
  private readonly draftBase = signal<readonly RiviniaSelectedOption<CollectionKey, T>[] | null>(
    null,
  );
  private readonly effectiveSelected = computed(() => this.engine.snapshot().selected);
  readonly selected = computed(() => this.draftBase() ?? this.effectiveSelected());
  readonly disabled = computed(() => this.engine.snapshot().disabled);
  private readonly normalizedLabels = computed(
    () => new Map(this.options().map((option) => [option.key, normalize(option.label)])),
  );
  readonly visibleOptions = computed(() => {
    const options = this.options();
    if (this.searchModeState() === 'external' && this.awaitingExternal()) return [];
    const query = normalize(this.queryState().trim());
    return this.searchModeState() === 'local' && query !== ''
      ? options.filter(
          (option) => this.normalizedLabels().get(option.key)?.includes(query) === true,
        )
      : options;
  });
  private readonly selectedKeys = computed(
    () => new Set(this.effectiveSelected().map(({ key }) => key)),
  );
  private readonly visibleByKey = computed(
    () => new Map(this.visibleOptions().map((option) => [option.key, option])),
  );
  readonly activeKey = computed(() => this.session.activeKey());
  readonly mode: SelectMode;
  readonly commitMode: SelectCommitMode;

  constructor(private readonly config: SelectControllerOptions<T>) {
    this.mode = config.mode;
    this.commitMode = config.commitMode ?? 'immediate';
    this.engine = new RiviniaSelection(config.mode, 'supplied');
    this.session = new RiviniaListboxSession(
      this.engine,
      { timeoutMs: 500, normalize },
      this.visibleOptions,
    );
  }

  setOptions(options: readonly RiviniaSelectOption<CollectionKey, T>[]): void {
    for (const option of options) {
      if (
        option.value === null ||
        option.value === undefined ||
        this.config.keyOf(option.value) !== option.key
      ) {
        throw new Error(
          'Select option key must match keyOf(value); null and undefined are reserved.',
        );
      }
    }
    this.engine.replaceOptions(options);
    this.awaitingExternal.set(false);
    const base = this.draftBase();
    if (base !== null) {
      const labels = new Map(options.map(({ key, label }) => [key, label]));
      this.draftBase.set(
        base.map((entry) => ({ ...entry, label: labels.get(entry.key) ?? entry.label })),
      );
    }
  }

  writeValue(value: SelectValue<T>): void {
    const values: readonly T[] =
      value === null
        ? []
        : this.mode === 'multiple'
          ? Array.isArray(value)
            ? (value as readonly T[])
            : this.invalidMultiple()
          : [value as T];
    this.engine.synchronize(
      values.map((item) => {
        if (item === null || item === undefined)
          throw new Error('Null and undefined are reserved.');
        return { key: this.config.keyOf(item), value: item };
      }),
    );
    if (this.draftBase() !== null) this.draftBase.set(this.effectiveSelected());
  }

  private invalidMultiple(): never {
    throw new Error('Multiple Select requires an array or null reset.');
  }

  setSearchMode(mode: SelectSearchMode): void {
    this.searchModeState.set(mode);
  }
  setAvailability(disabled: boolean, readonly: boolean): void {
    this.engine.setDisabled(disabled);
    this.readonlyState.set(readonly);
    if (disabled || readonly) this.close();
  }

  open(direction: 'first' | 'last' = 'first'): void {
    if (this.disabled() || this.readonly() || this.opened()) return;
    this.queryState.set('');
    this.awaitingExternal.set(false);
    if (this.commitMode === 'apply') this.draftBase.set(this.effectiveSelected());
    this.openState.set(true);
    this.session.enter(direction);
  }

  close(): void {
    const base = this.draftBase();
    this.draftBase.set(null);
    if (base !== null) this.engine.synchronize(base);
    this.session.leave();
    this.openState.set(false);
    this.queryState.set('');
    this.awaitingExternal.set(false);
  }

  search(query: string): void {
    if (
      !this.opened() ||
      this.disabled() ||
      this.readonly() ||
      this.searchModeState() === 'none' ||
      this.query() === query
    )
      return;
    this.queryState.set(query);
    if (this.searchModeState() === 'external') this.awaitingExternal.set(true);
    this.config.onQuery?.(query);
  }

  move(direction: NavigationDirection, count = 1): void {
    this.session.move(direction, count);
  }
  activate(key: CollectionKey): boolean {
    return this.session.activate(key);
  }
  isSelected(key: CollectionKey): boolean {
    return this.selectedKeys().has(key);
  }
  optionId(id: string, key: CollectionKey): string {
    return this.session.optionId(id, key);
  }
  select(key: CollectionKey): boolean {
    if (!this.opened() || this.readonly() || !this.visibleByKey().has(key)) return false;
    if (!this.engine.commit(key)) return false;
    if (this.draftBase() === null) this.emitCommit();
    return true;
  }
  clear(): boolean {
    if (this.readonly() || !this.engine.clear()) return false;
    if (this.draftBase() === null) this.emitCommit();
    return true;
  }
  apply(): boolean {
    const base = this.draftBase();
    if (base === null || this.disabled() || this.readonly()) return false;
    const selected = this.effectiveSelected();
    const changed =
      base.length !== selected.length ||
      base.some((entry, index) => {
        const candidate = selected.at(index);
        return (
          candidate === undefined ||
          entry.key !== candidate.key ||
          !Object.is(entry.value, candidate.value)
        );
      });
    this.draftBase.set(null);
    this.close();
    if (changed) this.emitCommit();
    return changed;
  }
  private emitCommit(): void {
    const values = this.effectiveSelected().map(({ value }) => value);
    this.config.onCommit(this.mode === 'single' ? (values[0] ?? null) : values);
  }
  /** Keyboard owner must be the actual listbox, not a projected interactive child. */
  handleListboxKey(event: KeyboardEvent, owner: EventTarget): boolean {
    if (
      !this.opened() ||
      this.disabled() ||
      this.readonly() ||
      event.defaultPrevented ||
      event.target !== owner ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    )
      return false;
    if (event.key === 'Enter' || event.key === ' ') {
      const key = this.activeKey();
      if (key !== null) this.select(key);
      event.preventDefault();
      return true;
    }
    // Escape is owned by the presentation (or Core overlay), not the selection engine.
    if (event.key === 'Escape' || event.key === 'Tab') return false;
    return this.session.handleKey(event, owner);
  }
  dispose(): void {
    this.close();
    this.engine.dispose();
  }
}
