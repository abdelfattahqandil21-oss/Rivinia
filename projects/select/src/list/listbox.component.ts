import type { FormValueControl } from '@angular/forms/signals';
import {
  Component,
  ChangeDetectionStrategy,
  input,
  model,
  output,
  computed,
  inject,
  ElementRef,
  DestroyRef,
  viewChild,
} from '@angular/core';
import { composedContains } from '@rivinia/core';
import type { CollectionKey } from '@rivinia/core';
import type { RiviniaSelectOption } from '@rivinia/select';
import {
  bindRiviniaSelectField,
  RiviniaListboxDirective,
  RiviniaListboxOptionDirective,
} from '@rivinia/select/headless';
import type { SelectValue, SelectMode, SelectSearchMode } from '@rivinia/select/headless';

@Component({
  selector: 'rv-listbox',
  standalone: true,
  imports: [RiviniaListboxDirective, RiviniaListboxOptionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './listbox.component.html',
  styleUrl: './listbox.component.css',
  host: { '(focusout)': 'onFocusOut($event)' },
})
export class RiviniaListboxComponent<T> implements FormValueControl<SelectValue<T>> {
  readonly options = input<readonly RiviniaSelectOption<CollectionKey, T>[]>([]);
  readonly keyOf = input.required<(value: T) => CollectionKey>();
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly value = model<SelectValue<T>>(null);
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly invalid = input(false);
  readonly required = input(false);
  readonly touched = input(false);
  readonly dirty = input(false);
  readonly touch = output();
  readonly pending = input(false);
  readonly placeholder = input('Select');
  readonly emptyLabel = input('No options');
  readonly noResultsLabel = input('No results');
  readonly clearLabel = input('Clear selection');
  readonly clearable = input(false);
  readonly queryChange = output<string>();
  readonly selectionChange = output<SelectValue<T>>();
  readonly mode = input<SelectMode>('single');
  readonly searchMode = input<SelectSearchMode>('none');
  readonly loadingLabel = input('Loading…');
  readonly searchLabel = input('Search');
  private composing = false;
  protected readonly field = bindRiviniaSelectField(this);
  protected readonly listId = computed(() => {
    const id = this.controlId();
    if (id === '' || /\s/u.test(id))
      throw new Error('Select controlId must be a nonempty whitespace-free document-unique ID.');
    return `${id}-list`;
  });
  private suppressTouch = false;
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected onFocusOut(event: FocusEvent): void {
    if (this.disabled() || this.suppressTouch) return;
    if (
      event.relatedTarget !== null &&
      'nodeType' in event.relatedTarget &&
      composedContains(this.host, event.relatedTarget as Node)
    )
      return;
    if (event.relatedTarget !== null) {
      this.touch.emit();
      this.onBoundaryExit();
      return;
    }
    queueMicrotask(() => {
      if (
        this.destroyRef.destroyed ||
        this.disabled() ||
        this.suppressTouch ||
        !this.host.isConnected
      )
        return;
      const active = this.host.ownerDocument.activeElement;
      if (active === null || !composedContains(this.host, active)) {
        this.touch.emit();
        this.onBoundaryExit();
      }
    });
  }
  protected clear(): void {
    this.field.sync().clear();
  }

  protected compositionStart(): void {
    this.composing = true;
  }
  protected compositionEnd(event: CompositionEvent): void {
    this.composing = false;
    this.onSearch(event);
  }
  protected onSearch(event: Event): void {
    if (
      this.composing ||
      event.target === null ||
      !('value' in event.target) ||
      typeof event.target.value !== 'string'
    )
      return;
    const control = this.field.sync();
    control.open();
    control.search(event.target.value);
  }
  protected searchKey(event: KeyboardEvent): void {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.list()?.focus();
    }
  }
  private readonly list = viewChild<RiviniaListboxDirective<T>>('list');
  focus(options?: FocusOptions): void {
    this.list()?.focus(options);
  }
  reset(): void {
    this.suppressTouch = true;
    this.field.current()?.close();
    queueMicrotask(() => {
      this.suppressTouch = false;
    });
  }
  private onBoundaryExit(): void {
    this.field.current()?.close();
  }
}
