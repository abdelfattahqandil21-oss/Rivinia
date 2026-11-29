import { signal, untracked } from '@angular/core';
import { createCollectionRegistry } from '@rivinia/core';
import type { CollectionKey, CollectionRegistration, ResourceHandle } from '@rivinia/core';

export interface RiviniaSelectionValue<TKey extends CollectionKey, TValue> {
  readonly key: TKey;
  readonly value: TValue;
}

export interface RiviniaSelectOption<
  TKey extends CollectionKey,
  TValue,
> extends RiviniaSelectionValue<TKey, TValue> {
  readonly label: string;
  readonly disabled?: boolean;
}

export interface RiviniaSelectedOption<
  TKey extends CollectionKey,
  TValue,
> extends RiviniaSelectionValue<TKey, TValue> {
  readonly label: string | undefined;
}

export interface RiviniaSelectionSnapshot<TKey extends CollectionKey, TValue> {
  readonly options: readonly RiviniaSelectOption<TKey, TValue>[];
  readonly selected: readonly RiviniaSelectedOption<TKey, TValue>[];
  readonly disabled: boolean;
  readonly disablement: number;
  readonly disposed: boolean;
}

export interface RiviniaOptionRegistration<
  TKey extends CollectionKey,
  TValue,
> extends ResourceHandle {
  update(option: Omit<RiviniaSelectOption<TKey, TValue>, 'key'>): void;
}

function validateKey(key: CollectionKey): void {
  if (typeof key !== 'string' && (typeof key !== 'number' || !Number.isFinite(key))) {
    throw new Error('Select keys must be strings or finite numbers.');
  }
}

function sameValue<TKey extends CollectionKey, TValue>(
  left: RiviniaSelectionValue<TKey, TValue>,
  right: RiviniaSelectionValue<TKey, TValue>,
): boolean {
  return left.key === right.key && Object.is(left.value, right.value);
}

/** Owner-scoped keyed selection. Binding adapters own external value shapes. */
export class RiviniaSelection<TKey extends CollectionKey, TValue> implements ResourceHandle {
  private registry = createCollectionRegistry<TKey, RiviniaSelectOption<TKey, TValue>>();
  private readonly state = signal<RiviniaSelectionSnapshot<TKey, TValue>>(
    Object.freeze({
      options: Object.freeze([]),
      selected: Object.freeze([]),
      disabled: false,
      disablement: 0,
      disposed: false,
    }),
  );
  private updating = false;
  readonly snapshot = this.state.asReadonly();

  constructor(
    readonly mode: 'single' | 'multiple',
    private readonly source: 'supplied' | 'projected',
  ) {}

  get disposed(): boolean {
    return untracked(this.state).disposed;
  }

  replaceOptions(options: readonly RiviniaSelectOption<TKey, TValue>[]): void {
    this.mutate(() => {
      this.requireSource('supplied');
      const next = createCollectionRegistry<TKey, RiviniaSelectOption<TKey, TValue>>();
      for (const option of options) {
        const entry = this.copyOption(option.key, option);
        next.register(entry.key, entry);
      }
      this.registry.clear();
      this.registry = next;
      this.publishCollection();
    });
  }

  registerOption(
    option: RiviniaSelectOption<TKey, TValue>,
  ): RiviniaOptionRegistration<TKey, TValue> {
    return this.mutate(() => {
      this.requireSource('projected');
      const entry = this.copyOption(option.key, option);
      const handle: CollectionRegistration<RiviniaSelectOption<TKey, TValue>> =
        this.registry.register(entry.key, entry);
      this.publishCollection();
      return {
        get disposed() {
          return handle.disposed;
        },
        update: (next) => {
          this.mutate(() => {
            if (handle.disposed) throw new Error('Select option registration is disposed.');
            handle.update(this.copyOption(entry.key, next));
            this.publishCollection();
          });
        },
        dispose: () => {
          if (handle.disposed) return;
          this.mutate(() => {
            handle.dispose();
            this.publishCollection();
          });
        },
      };
    });
  }

  reorderOptions(keys: readonly TKey[]): void {
    this.mutate(() => {
      this.requireSource('projected');
      this.registry.reorder([...keys]);
      this.publishCollection();
    });
  }

  synchronize(values: readonly RiviniaSelectionValue<TKey, TValue>[]): void {
    this.mutate(() => {
      if (this.mode === 'single' && values.length > 1) {
        throw new Error('Single Select accepts at most one selected identity.');
      }
      const previous = this.state();
      const labels = new Map(previous.selected.map(({ key, label }) => [key, label]));
      const keys = new Set<TKey>();
      const selected: RiviniaSelectedOption<TKey, TValue>[] = [];
      for (const { key, value } of values) {
        validateKey(key);
        if (keys.has(key)) throw new Error('Duplicate selected identity.');
        keys.add(key);
        selected.push(
          Object.freeze({
            key,
            value,
            label: this.registry.find(key)?.value.label ?? labels.get(key),
          }),
        );
      }
      this.publish(previous.options, selected);
    });
  }

  commit(key: TKey): boolean {
    return this.mutate(() => {
      const previous = this.state();
      const option = this.registry.find(key)?.value;
      if (previous.disabled || option === undefined || option.disabled) return false;
      const existing = previous.selected.find((entry) => entry.key === key);
      if (this.mode === 'single' && existing !== undefined) return false;
      const selected = Object.freeze({ key, value: option.value, label: option.label });
      const next =
        this.mode === 'single'
          ? [selected]
          : existing === undefined
            ? [...previous.selected, selected]
            : previous.selected.filter((entry) => entry !== existing);
      this.publish(previous.options, next);
      return true;
    });
  }

  remove(key: TKey): boolean {
    return this.mutate(() => {
      const previous = this.state();
      if (previous.disabled) return false;
      const selected = previous.selected.filter((entry) => entry.key !== key);
      if (selected.length === previous.selected.length) return false;
      this.publish(previous.options, selected);
      return true;
    });
  }

  clear(): boolean {
    return this.mutate(() => {
      const previous = this.state();
      if (previous.disabled || previous.selected.length === 0) return false;
      this.publish(previous.options, []);
      return true;
    });
  }

  setDisabled(disabled: boolean): void {
    this.mutate(() => {
      const previous = this.state();
      if (previous.disabled !== disabled) {
        this.state.set(
          Object.freeze({
            ...previous,
            disabled,
            disablement: previous.disablement + Number(disabled),
          }),
        );
      }
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.mutate(() => {
      this.registry.clear();
      this.state.set(
        Object.freeze({
          options: Object.freeze([]),
          selected: Object.freeze([]),
          disabled: true,
          disablement: this.state().disablement,
          disposed: true,
        }),
      );
    });
  }

  private mutate<TResult>(update: () => TResult): TResult {
    if (this.updating) throw new Error('Reentrant Select mutation.');
    if (this.disposed) throw new Error('Selection engine is disposed.');
    this.updating = true;
    try {
      return untracked(update);
    } finally {
      this.updating = false;
    }
  }

  private requireSource(source: 'supplied' | 'projected'): void {
    if (this.source !== source) throw new Error('Select option sources cannot be mixed.');
  }

  private copyOption(
    key: TKey,
    option: Omit<RiviniaSelectOption<TKey, TValue>, 'key'>,
  ): RiviniaSelectOption<TKey, TValue> {
    validateKey(key);
    return Object.freeze({
      key,
      value: option.value,
      label: option.label,
      disabled: option.disabled ?? false,
    });
  }

  private publishCollection(): void {
    const options = this.registry.entries().map((entry) => entry.value);
    const selected = this.state().selected.map((entry) => {
      const current = this.registry.find(entry.key)?.value;
      return current === undefined || current.label === entry.label
        ? entry
        : Object.freeze({ ...entry, label: current.label });
    });
    this.publish(options, selected);
  }

  private publish(
    options: readonly RiviniaSelectOption<TKey, TValue>[],
    selected: readonly RiviniaSelectedOption<TKey, TValue>[],
  ): void {
    const previous = this.state();
    const nextOptions =
      options === previous.options ||
      (options.length === previous.options.length &&
        options.every((entry, index) => {
          const prior = previous.options[index];
          return (
            prior !== undefined &&
            sameValue(entry, prior) &&
            entry.label === prior.label &&
            entry.disabled === prior.disabled
          );
        }))
        ? previous.options
        : Object.freeze(options);
    const nextSelected =
      selected.length === previous.selected.length &&
      selected.every((entry, index) => {
        const prior = previous.selected[index];
        return prior !== undefined && sameValue(entry, prior) && entry.label === prior.label;
      })
        ? previous.selected
        : Object.freeze(selected);
    if (nextOptions !== previous.options || nextSelected !== previous.selected) {
      this.state.set(Object.freeze({ ...previous, options: nextOptions, selected: nextSelected }));
    }
  }
}
