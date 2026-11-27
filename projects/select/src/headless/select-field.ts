import { DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import type { InputSignal, ModelSignal, OutputEmitterRef, Signal } from '@angular/core';
import type { CollectionKey } from '@rivinia/core';
import type { RiviniaSelectOption } from '@rivinia/select';
import { RiviniaSelectController } from './select-controller';
import type {
  SelectCommitMode,
  SelectMode,
  SelectSearchMode,
  SelectValue,
} from './select-controller';

export interface SelectFieldBindings<T> {
  readonly options: InputSignal<readonly RiviniaSelectOption<CollectionKey, T>[]>;
  readonly keyOf: InputSignal<(value: T) => CollectionKey>;
  readonly mode: Signal<SelectMode>;
  readonly commitMode?: Signal<SelectCommitMode>;
  readonly value: ModelSignal<SelectValue<T>>;
  readonly disabled: InputSignal<boolean>;
  readonly readonly: InputSignal<boolean>;
  readonly searchMode: InputSignal<SelectSearchMode>;
  readonly queryChange: OutputEmitterRef<string>;
  readonly selectionChange: OutputEmitterRef<SelectValue<T>>;
}

/** Angular component binding; create in the component injection context. */
export function bindRiviniaSelectField<T>(bindings: SelectFieldBindings<T>): {
  readonly current: () => RiviniaSelectController<T> | null;
  readonly sync: () => RiviniaSelectController<T>;
} {
  const current = signal<RiviniaSelectController<T> | null>(null);
  let controller: RiviniaSelectController<T> | undefined;
  let previousOptions: readonly RiviniaSelectOption<CollectionKey, T>[] | undefined;
  let previousKeyOf: ((value: T) => CollectionKey) | undefined;
  let previousValue: SelectValue<T> | undefined;
  function sync(): RiviniaSelectController<T> {
    const mode = bindings.mode();
    const commitMode = bindings.commitMode?.() ?? 'immediate';
    const keyOf = bindings.keyOf();
    const options = bindings.options();
    const value = bindings.value();
    const disabled = bindings.disabled();
    const readonly = bindings.readonly();
    const searchMode = bindings.searchMode();
    return untracked(() => {
      controller ??= new RiviniaSelectController<T>({
        mode,
        commitMode,
        keyOf: (item) => bindings.keyOf()(item),
        onCommit: (next) => {
          previousValue = next;
          bindings.value.set(next);
          bindings.selectionChange.emit(next);
        },
        onQuery: (query) => {
          bindings.queryChange.emit(query);
        },
      });
      if (controller.mode !== mode || controller.commitMode !== commitMode)
        throw new Error('Select mode is fixed for the lifetime of a control.');
      if (previousKeyOf !== undefined && previousKeyOf !== keyOf)
        throw new Error('Select keyOf must be stable.');
      if (previousOptions !== options) {
        controller.setOptions(options);
        previousOptions = options;
      }
      if (!Object.is(previousValue, value)) {
        controller.writeValue(value);
        previousValue = value;
      }
      previousKeyOf = keyOf;
      controller.setSearchMode(searchMode);
      controller.setAvailability(disabled, readonly);
      current.set(controller);
      return controller;
    });
  }
  effect(() => {
    sync();
  });
  inject(DestroyRef).onDestroy(() => controller?.dispose());
  return { current: current.asReadonly(), sync };
}
