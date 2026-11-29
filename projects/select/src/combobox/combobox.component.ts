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
  ErrorHandler,
  Injector,
  afterNextRender,
  afterRenderEffect,
  viewChild,
  signal,
} from '@angular/core';
import type { CollectionKey, OwnershipId, Placement, ResourceHandle } from '@rivinia/core';
import { composedContains } from '@rivinia/core';
import {
  bindRiviniaSelectField,
  RiviniaListboxDirective,
  RiviniaListboxOptionDirective,
} from '@rivinia/select/headless';
import type {
  RiviniaSelectOption,
  SelectValue,
  SelectMode,
  SelectSearchMode,
} from '@rivinia/select/headless';
import { connectRiviniaSelectPanel } from '../overlay/floating-panel';
import type { SelectCloseReason } from '../overlay/floating-panel';

@Component({
  selector: 'rv-combobox',
  standalone: true,
  imports: [RiviniaListboxDirective, RiviniaListboxOptionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './combobox.component.html',
  styleUrl: './combobox.component.css',
  host: { '(focusout)': 'onFocusOut($event)' },
})
export class RiviniaComboboxComponent<T> implements FormValueControl<SelectValue<T>> {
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
  private readonly singleMode = signal<SelectMode>('single');
  readonly mode = this.singleMode.asReadonly();
  readonly searchMode = input<SelectSearchMode>('local');
  protected readonly field = bindRiviniaSelectField(this);
  protected readonly listId = computed(() => {
    const id = this.controlId();
    if (id === '' || /\s/u.test(id))
      throw new Error('Select controlId must be a nonempty whitespace-free document-unique ID.');
    return `${id}-list`;
  });
  protected readonly summary = computed(
    () =>
      this.field
        .current()
        ?.selected()
        .map(({ key, label }) => label ?? String(key))
        .join(', ') || this.placeholder(),
  );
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
    this.focus({ preventScroll: true });
    this.field.sync().clear();
  }
  protected toggle(): void {
    if (this.field.sync().opened()) this.close(true);
    else {
      this.focus({ preventScroll: true });
      this.open();
    }
  }

  readonly parentOverlay = input<OwnershipId | null>(null);
  readonly overlayScope = input<symbol>();
  readonly placement = input<Placement>('bottom-start');
  readonly loadingLabel = input('Loading…');
  readonly searchLabel = input('Search');
  readonly panelError = output<unknown>();
  readonly openedChange = output<boolean>();
  protected readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  protected readonly origin = viewChild<ElementRef<HTMLElement>>('origin');
  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  protected readonly list = viewChild<RiviniaListboxDirective<T>>('list');
  private readonly injector = inject(Injector);
  private readonly errorHandler = inject(ErrorHandler);
  private connection: ResourceHandle | undefined;
  private generation = 0;
  protected readonly ready = signal(false);
  private composing = false;
  constructor() {
    afterRenderEffect(() => {
      if (this.ready() && (this.disabled() || this.readonly() || !this.field.current()?.opened()))
        this.close(false);
    });
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      this.connection?.dispose();
    });
  }
  protected open(direction: 'first' | 'last' = 'first'): void {
    const control = this.field.sync();
    if (control.opened() || control.disabled() || control.readonly()) return;
    control.open(direction);
    const generation = ++this.generation;
    afterNextRender(
      () => {
        if (this.destroyRef.destroyed || generation !== this.generation || !control.opened())
          return;
        const origin = this.origin()?.nativeElement;
        const panel = this.panel()?.nativeElement;
        if (!origin || !panel) {
          this.close(false);
          return;
        }
        try {
          const scopeId = this.overlayScope();
          this.connection = connectRiviniaSelectPanel({
            origin,
            panel,
            parentId: this.parentOverlay(),
            ...(scopeId === undefined ? {} : { scopeId }),
            placement: this.placement(),
            onClose: (reason) => {
              this.dismiss(reason);
            },
            onError: (error) => {
              this.report(error);
            },
          });
          this.ready.set(true);
          this.openedChange.emit(true);
        } catch (error) {
          this.close(false);
          this.report(error);
        }
      },
      { injector: this.injector },
    );
  }
  focus(options?: FocusOptions): void {
    this.search()?.nativeElement.focus(options);
  }
  reset(): void {
    this.suppressTouch = true;
    this.close(false);
    queueMicrotask(() => {
      this.suppressTouch = false;
    });
  }
  private report(error: unknown): void {
    this.panelError.emit(error);
    this.errorHandler.handleError(error);
  }
  private dismiss(reason: SelectCloseReason): void {
    this.close(reason === 'escape' || reason === 'native-cancel');
  }
  protected close(restore: boolean): void {
    if (this.destroyRef.destroyed) return;
    this.generation++;
    const origin = this.origin()?.nativeElement;
    const active = this.host.ownerDocument.activeElement;
    const owned = active !== null && composedContains(this.host, active);
    const wasReady = this.ready();
    this.ready.set(false);
    const connection = this.connection;
    this.connection = undefined;
    this.field.current()?.close();
    try {
      connection?.dispose();
    } finally {
      if (restore && owned && origin?.isConnected && !this.disabled() && !this.readonly())
        this.focus({ preventScroll: true });
    }
    if (wasReady) this.openedChange.emit(false);
  }
  private onBoundaryExit(): void {
    this.close(false);
  }
  protected prepareEdit(event: Event): void {
    if (!this.field.sync().opened() && event.target instanceof HTMLInputElement)
      event.target.select();
  }
  protected compositionStart(event: CompositionEvent): void {
    this.prepareEdit(event);
    this.composing = true;
  }
  protected compositionEnd(event: CompositionEvent): void {
    this.composing = false;
    this.onSearch(event);
  }
  protected onSearch(event: Event): void {
    if (this.composing) return;
    const target = event.target;
    if (target === null || !('value' in target) || typeof target.value !== 'string') return;
    this.open();
    this.field.sync().search(target.value);
  }

  protected inputKey(event: KeyboardEvent): void {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      this.composing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete')
      this.prepareEdit(event);
    if (event.shiftKey) return;
    const control = this.field.sync();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!control.opened()) this.open(event.key === 'ArrowUp' ? 'last' : 'first');
      else control.move(event.key === 'ArrowUp' ? 'previous' : 'next');
    } else if (event.key === 'Enter' && control.opened()) {
      const key = control.activeKey();
      if (key !== null) {
        event.preventDefault();
        control.select(key);
        this.onPick();
      }
    }
  }
  protected onPick(): void {
    this.close(true);
  }
}
