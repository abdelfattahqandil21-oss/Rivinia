import {
  Directive,
  ElementRef,
  afterRenderEffect,
  computed,
  contentChildren,
  inject,
  input,
  output,
} from '@angular/core';
import { revealInScrollContainer } from '@rivinia/core';
import type { CollectionKey } from '@rivinia/core';
import type { RiviniaSelectController } from './select-controller';

@Directive({
  selector: '[rvListboxOption]',
  standalone: true,
  host: {
    role: 'option',
    '[attr.id]': 'optionId()',
    '[attr.aria-selected]': 'controller().isSelected(optionKey())',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.data-active]': 'controller().activeKey() === optionKey() ? "" : null',
    '(mousedown)': 'preserveFocus($event)',
    '(click)': 'pick()',
  },
})
export class RiviniaListboxOptionDirective<T> {
  readonly controller = input.required<RiviniaSelectController<T>>();
  readonly listboxId = input.required<string>();
  readonly optionKey = input.required<CollectionKey>({ alias: 'rvListboxOption' });
  readonly disabled = input(false);
  readonly picked = output<CollectionKey>();
  readonly optionId = computed(() =>
    this.controller().optionId(this.listboxId(), this.optionKey()),
  );
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected preserveFocus(event: MouseEvent): void {
    if (event.button === 0 && this.controller().opened()) event.preventDefault();
  }
  protected pick(): void {
    const control = this.controller();
    if (this.disabled()) return;
    if (!control.opened()) control.open();
    if (control.disabled() || control.readonly() || !control.activate(this.optionKey())) return;
    control.select(this.optionKey());
    this.picked.emit(this.optionKey());
  }
}

@Directive({
  selector: '[rvListbox]',
  standalone: true,
  exportAs: 'rvListbox',
  host: {
    role: 'listbox',
    '[attr.id]': 'listboxId()',
    '[attr.aria-label]': 'label()',
    '[attr.aria-multiselectable]': 'controller().mode === "multiple" ? true : null',
    '[attr.aria-disabled]': 'controller().disabled()',
    '[attr.aria-required]': 'required()',
    '[attr.aria-invalid]': 'invalid()',
    '[attr.aria-busy]': 'pending()',
    '[attr.tabindex]':
      'focusable() && !controller().disabled() && !controller().readonly() ? 0 : -1',
    '[attr.aria-activedescendant]': 'focusable() ? activeDescendant() : null',
    '(focus)': 'enter()',
    '(keydown)': 'onKey($event)',
  },
})
export class RiviniaListboxDirective<T> {
  readonly controller = input.required<RiviniaSelectController<T>>({ alias: 'rvListbox' });
  readonly listboxId = input.required<string>();
  readonly label = input.required<string>();
  readonly focusable = input(true);
  readonly required = input(false);
  readonly invalid = input(false);
  readonly pending = input(false);
  readonly picked = output<CollectionKey>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly rows = contentChildren(RiviniaListboxOptionDirective, { descendants: true });
  private readonly rowMap = computed(
    () =>
      new Map(
        this.rows()
          .filter((row) => row.listboxId() === this.listboxId())
          .map((row) => [row.optionKey(), row]),
      ),
  );
  private readonly activeRow = computed(() => {
    const key = this.controller().activeKey();
    return key === null ? undefined : this.rowMap().get(key);
  });
  readonly activeDescendant = computed(() => this.activeRow()?.optionId() ?? null);
  constructor() {
    afterRenderEffect(() => {
      const row = this.activeRow();
      if (
        row &&
        this.host.isConnected &&
        row.element.isConnected &&
        this.host.contains(row.element)
      ) {
        revealInScrollContainer(this.host, row.element);
      }
    });
  }
  focus(options: FocusOptions = { preventScroll: true }): void {
    if (this.host.isConnected) this.host.focus(options);
  }
  protected enter(): void {
    this.controller().open();
  }
  protected onKey(event: KeyboardEvent): void {
    const control = this.controller();
    if (!control.opened()) control.open();
    if (
      (event.key === 'PageUp' || event.key === 'PageDown') &&
      event.target === this.host &&
      !event.defaultPrevented &&
      !event.isComposing &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.shiftKey &&
      !control.disabled() &&
      !control.readonly()
    ) {
      const rowHeight = this.activeRow()?.element.getBoundingClientRect().height ?? 0;
      const count =
        rowHeight > 0
          ? Math.min(10000, Math.max(1, Math.floor(this.host.clientHeight / rowHeight)))
          : 1;
      control.move(event.key === 'PageUp' ? 'previous' : 'next', count);
      event.preventDefault();
      return;
    }
    const key = control.activeKey();
    if (
      control.handleListboxKey(event, this.host) &&
      key !== null &&
      (event.key === 'Enter' || event.key === ' ')
    )
      this.picked.emit(key);
  }
}
