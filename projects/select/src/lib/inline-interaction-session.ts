import { computed, linkedSignal } from '@angular/core';
import { createNavigationIndex, resolveNavigation, resolveTypeahead } from '@rivinia/core';
import type { CollectionKey, NavigationDirection, TypeaheadState } from '@rivinia/core';
import type { RiviniaSelection, RiviniaSelectOption } from './selection-engine';

const graphemes = new Intl.Segmenter();

const navigationKeys = new Map<string, NavigationDirection>([
  ['ArrowDown', 'next'],
  ['ArrowUp', 'previous'],
  ['Home', 'first'],
  ['End', 'last'],
]);

interface ActiveOption<TKey extends CollectionKey> {
  readonly key: TKey | null;
  readonly pendingInitialFocus: 'first' | 'last' | null;
  readonly typeahead: TypeaheadState | null;
}

export interface RiviniaTypeaheadPolicy {
  readonly timeoutMs: number;
  readonly normalize: (text: string) => string;
}

function initialKey<TKey extends CollectionKey>(
  items: readonly { key: TKey; eligible: boolean }[],
  selected: readonly { key: TKey }[],
  direction: 'first' | 'last' = 'first',
): TKey | null {
  const eligible = new Set(items.filter((item) => item.eligible).map((item) => item.key));
  return (
    selected.find(({ key }) => eligible.has(key))?.key ??
    resolveNavigation({ items, activeKey: null, direction, wrap: false })
  );
}

/** Listbox interaction session; the renderer owns DOM focus and mounted option confirmation. */
export class RiviniaListboxSession<TKey extends CollectionKey, TValue> {
  private readonly items = computed(() =>
    this.visibleOptions().map(({ key, label, disabled }) => ({
      key,
      label,
      eligible: !disabled,
    })),
  );

  private readonly visibleOptions = computed(
    () => this.projectOptions?.() ?? this.engine.snapshot().options,
  );
  private readonly navigation = computed(() => createNavigationIndex(this.items()));
  private readonly byKey = computed(
    () => new Map(this.visibleOptions().map((option) => [option.key, option])),
  );
  private readonly selectedKeys = computed(
    () => new Set(this.engine.snapshot().selected.map(({ key }) => key)),
  );
  private readonly active = linkedSignal({
    source: () => ({ snapshot: this.engine.snapshot(), items: this.items() }),
    computation: ({ snapshot, items }, previous): ActiveOption<TKey> | null => {
      const state = previous?.value;
      if (
        !state ||
        snapshot.disabled ||
        snapshot.disposed ||
        snapshot.disablement !== previous.source.snapshot.disablement
      ) {
        return null;
      }
      if (items === previous.source.items) return state;

      if (state.key === null) {
        if (!state.pendingInitialFocus) return state;
        const key = initialKey(items, snapshot.selected, state.pendingInitialFocus);
        return {
          ...state,
          key,
          pendingInitialFocus: key === null ? state.pendingInitialFocus : null,
        };
      }
      if (items.some(({ key, eligible }) => key === state.key && eligible)) return state;

      const index = previous.source.items.findIndex(({ key }) => key === state.key);
      const key =
        items.slice(index).find((item) => item.eligible)?.key ??
        items
          .slice(0, index)
          .reverse()
          .find((item) => item.eligible)?.key ??
        null;
      return { ...state, key, pendingInitialFocus: key === null ? 'first' : null };
    },
  });

  readonly activeKey = computed(() => this.active()?.key ?? null);

  constructor(
    private readonly engine: RiviniaSelection<TKey, TValue>,
    private readonly typeaheadPolicy?: RiviniaTypeaheadPolicy,
    private readonly projectOptions?: () => readonly RiviniaSelectOption<TKey, TValue>[],
  ) {}

  enter(direction: 'first' | 'last' = 'first'): void {
    const { disabled, disposed, selected } = this.engine.snapshot();
    if (disabled || disposed || this.active() !== null) return;
    const key = initialKey(this.items(), selected, direction);
    this.active.set({ key, pendingInitialFocus: key === null ? direction : null, typeahead: null });
  }

  leave(): void {
    this.active.set(null);
  }

  // The renderer supplies the namespace and label and confirms that a visible option belongs to this listbox.
  listboxState(
    listboxId: string,
    labelledBy: string,
    ownsVisibleOption: (key: TKey, id: string) => boolean,
  ) {
    const { disabled, disposed } = this.engine.snapshot();
    const key = this.activeKey();
    const id = key === null ? undefined : this.optionId(listboxId, key);
    return {
      role: 'listbox',
      ariaLabelledBy: labelledBy,
      tabIndex: disabled || disposed ? -1 : 0,
      ariaDisabled: disabled || disposed,
      ariaMultiselectable: this.engine.mode === 'multiple' ? true : undefined,
      ariaActiveDescendant:
        key !== null && id !== undefined && ownsVisibleOption(key, id) ? id : undefined,
    };
  }

  optionState(listboxId: string, key: TKey) {
    const option = this.byKey().get(key);
    if (option === undefined) return undefined;
    return {
      role: 'option',
      id: this.optionId(listboxId, key),
      ariaSelected: this.selectedKeys().has(key),
      ariaDisabled: option.disabled ?? false,
      active: this.activeKey() === key,
    };
  }

  activate(key: TKey): boolean {
    const state = this.active();
    const option = this.byKey().get(key);
    if (state === null || option === undefined || option.disabled) return false;
    this.active.set({ key, pendingInitialFocus: null, typeahead: null });
    return true;
  }

  move(direction: NavigationDirection, count = 1): void {
    const state = this.active();
    if (state === null) return;
    if (!Number.isInteger(count) || count < 1 || count > 10000)
      throw new RangeError('Invalid navigation step count.');
    let key = state.key;
    const index = this.navigation();
    for (let step = 0; step < count; step++) {
      const next = index.resolve(key, direction, false);
      if (next === key) break;
      key = next;
    }
    this.active.set({ key, pendingInitialFocus: null, typeahead: null });
  }

  handleKey(event: KeyboardEvent, listbox: EventTarget): boolean {
    const state = this.active();
    if (
      state === null ||
      event.target !== listbox ||
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return false;
    }

    const direction = navigationKeys.get(event.key);
    if (direction !== undefined) {
      this.move(direction);
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (state.key !== null) this.engine.commit(state.key);
    } else if (event.key === 'Escape') {
      this.leave();
    } else if (
      this.typeaheadPolicy &&
      graphemes.segment(event.key).containing(0)?.segment === event.key
    ) {
      const result = resolveTypeahead({
        ...this.typeaheadPolicy,
        items: this.items(),
        activeKey: state.key,
        input: event.key,
        now: event.timeStamp,
        previous: state.typeahead,
      });
      this.active.set({
        key: result.key ?? state.key,
        pendingInitialFocus: null,
        typeahead: result.state,
      });
    } else {
      return false;
    }

    event.preventDefault();
    return true;
  }

  optionId(listboxId: string, key: TKey): string {
    return `rv-option-${encodeURIComponent(JSON.stringify(listboxId))}:${encodeURIComponent(JSON.stringify(key))}`;
  }
}
