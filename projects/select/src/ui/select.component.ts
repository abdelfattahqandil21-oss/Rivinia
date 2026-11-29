import { NgTemplateOutlet } from '@angular/common';
import type { FormValueControl } from '@angular/forms/signals';
import type { TemplateRef } from '@angular/core';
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
  viewChildren,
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
  RiviniaSelectedOption,
  SelectValue,
  SelectMode,
  SelectCommitMode,
  SelectSearchMode,
} from '@rivinia/select/headless';
import { connectRiviniaSelectPanel } from '../overlay/floating-panel';
import type { SelectCloseReason } from '../overlay/floating-panel';

export type SelectAppearance = 'outline' | 'filled' | 'underline' | 'plain';
export type SelectLabelMode = 'placeholder' | 'external' | 'floating' | 'stacked';
export type SelectSize = 'small' | 'medium' | 'large';
export type SelectChipLayout = 'wrap' | 'summary';
export type SelectPanelDataStatus = 'idle' | 'initial' | 'searching' | 'more' | 'ready' | 'error';
export type SelectOptionIndicator = 'checkbox' | 'checkmark';

@Component({
  selector: 'rv-select',
  standalone: true,
  imports: [NgTemplateOutlet, RiviniaListboxDirective, RiviniaListboxOptionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './select.component.html',
  styleUrl: './select.component.css',
  host: { '(focusout)': 'onFocusOut($event)' },
})
export class RiviniaSelectComponent<T> implements FormValueControl<SelectValue<T>> {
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
  readonly hint = input('');
  readonly validationMessage = input('');
  readonly warning = input('');
  readonly selectionCountLabel = input<((count: number) => string) | null>(null);
  readonly placeholder = input('Select');
  readonly appearance = input<SelectAppearance>('outline');
  readonly labelMode = input<SelectLabelMode>('floating');
  readonly size = input<SelectSize>('medium');
  readonly chipLayout = input<SelectChipLayout>('wrap');
  readonly overflowLabel = input<(count: number) => string>(
    (count) => `${String(count)} more selected`,
  );
  readonly dataStatus = input<SelectPanelDataStatus>('idle');
  readonly searchingLabel = input('Searching…');
  readonly loadingMoreLabel = input('Loading more…');
  readonly loadErrorLabel = input('Unable to load options');
  readonly retryLabel = input('Retry');
  readonly retry = output();
  readonly hasMore = input(false);
  readonly virtualRowHeight = input<number | null>(null);
  /** Target maximum visible options; null retains the legacy panel height. */
  readonly visibleRows = input<number | null>(null);
  protected readonly visibleRowCount = computed(() => {
    const count = this.visibleRows();
    return count !== null && Number.isSafeInteger(count) && count > 0 ? count : null;
  });
  readonly loadMoreLabel = input('Load more');
  readonly loadMore = output();
  readonly optionIndicator = input<SelectOptionIndicator>('checkbox');
  readonly removeOptionLabel = input<(label: string) => string>((label) => `Remove ${label}`);
  /** Replaces option content only; the library retains the option wrapper and its semantics. */
  readonly optionTemplate = input<TemplateRef<{
    $implicit: RiviniaSelectOption<CollectionKey, T>;
  }> | null>(null);
  /** Optional single-value trigger content; multi-value summaries remain library-owned. */
  readonly selectedValueTemplate = input<TemplateRef<{
    $implicit: RiviniaSelectedOption<CollectionKey, T>;
  }> | null>(null);
  readonly emptyLabel = input('No options');
  readonly noResultsLabel = input('No results');
  readonly clearLabel = input('Clear selection');
  readonly clearable = input(false);
  readonly queryChange = output<string>();
  readonly selectionChange = output<SelectValue<T>>();
  readonly mode = input<SelectMode>('single');
  readonly commitMode = input<SelectCommitMode>('immediate');
  readonly applyLabel = input('Apply');
  readonly cancelLabel = input('Cancel');
  readonly searchMode = input<SelectSearchMode>('none');
  protected readonly field = bindRiviniaSelectField(this);
  protected readonly listId = computed(() => {
    const id = this.controlId();
    if (id === '' || /\s/u.test(id))
      throw new Error('Select controlId must be a nonempty whitespace-free document-unique ID.');
    return `${id}-list`;
  });
  protected readonly descriptionId = computed(() => `${this.controlId()}-description`);
  protected readonly description = computed(
    () => (this.invalid() ? this.validationMessage() : this.warning()) || this.hint(),
  );
  protected readonly countId = computed(() => `${this.controlId()}-count`);
  protected readonly countText = computed(() => {
    const format = this.selectionCountLabel();
    const control = this.field.current();
    return format && control && this.mode() === 'multiple'
      ? format(control.workingSelection().length)
      : '';
  });
  protected readonly descriptions = computed(
    () =>
      [this.description() && this.descriptionId(), this.countText() && this.countId()]
        .filter(Boolean)
        .join(' ') || null,
  );
  protected readonly summary = computed(
    () =>
      this.field
        .current()
        ?.selected()
        .map(({ key, label }) => label ?? String(key))
        .join(', ') || this.placeholder(),
  );
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly scrollTop = signal(0);
  private readonly viewportHeight = signal(0);
  private readonly rowHeight = computed(() => {
    const height = this.virtualRowHeight();
    return height !== null && Number.isFinite(height) && height > 0 ? height : null;
  });
  protected readonly virtualHeight = computed(() => {
    const height = this.rowHeight();
    return height === null ? null : height * this.visibleOptions().length;
  });
  private readonly visibleOptions = computed(() => this.field.current()?.visibleOptions() ?? []);
  private readonly optionIndexes = computed(
    () => new Map(this.visibleOptions().map(({ key }, index) => [key, index])),
  );
  protected readonly renderedOptions = computed(() => {
    const options = this.visibleOptions();
    const height = this.rowHeight();
    if (height === null) return options.map((option, index) => ({ option, index, offset: null }));
    const lastStart = Math.max(0, options.length - 1);
    const start = Math.min(lastStart, Math.max(0, Math.floor(this.scrollTop() / height) - 4));
    const end = Math.min(
      options.length,
      start + Math.ceil(Math.max(this.viewportHeight(), height) / height) + 8,
    );
    const rows = options.slice(start, end).map((option, index) => ({
      option,
      index: start + index,
      offset: (start + index) * height,
    }));
    const active = this.field.current()?.activeKey();
    const index = active == null ? undefined : this.optionIndexes().get(active);
    const option = index === undefined ? undefined : options[index];
    if (index !== undefined && option && (index < start || index >= end)) {
      const row = { option, index, offset: index * height };
      if (index < start) rows.unshift(row);
      else rows.push(row);
    }
    return rows;
  });
  private observeVisibleRows(): void {
    afterRenderEffect((onCleanup) => {
      const count = this.visibleRowCount();
      const viewport = this.viewport()?.nativeElement;
      const rowHeight = this.rowHeight();
      const optionCount = this.visibleOptions().length;
      const stage = viewport?.querySelector<HTMLElement>('.rv-select-option-stage');
      const view = viewport?.ownerDocument.defaultView;
      if (count === null || !viewport || !stage || !view || optionCount === 0) return;
      const rows =
        rowHeight === null
          ? Array.from(stage.querySelectorAll<HTMLElement>(':scope > .rv-select-option')).slice(
              0,
              count,
            )
          : [];
      const properties = [
        '--rv-select-visible-list-height',
        '--rv-select-visible-first-row',
      ] as const;
      const measure = (): void => {
        if (!viewport.isConnected) return;
        const style = view.getComputedStyle(viewport);
        const length = (value: string): number => Number.parseFloat(value) || 0;
        const padding =
          length(style.paddingBlockStart) +
          length(style.paddingBlockEnd) +
          length(style.borderBlockStartWidth) +
          length(style.borderBlockEndWidth);
        const first = rows[0];
        const last = rows.at(-1);
        const firstHeight =
          rowHeight ??
          (first
            ? first.getBoundingClientRect().bottom -
              stage.getBoundingClientRect().top +
              length(view.getComputedStyle(first).marginBlockEnd)
            : 0);
        const height =
          rowHeight === null
            ? last
              ? last.getBoundingClientRect().bottom -
                stage.getBoundingClientRect().top +
                length(view.getComputedStyle(last).marginBlockEnd)
              : 0
            : Math.min(count, optionCount) * rowHeight;
        if (height <= 0) return;
        const values = [height + padding, firstHeight + padding];
        for (const [index, property] of properties.entries()) {
          const value = `${String(values[index])}px`;
          if (viewport.style.getPropertyValue(property) !== value)
            viewport.style.setProperty(property, value);
        }
      };
      measure();
      const Observer = view.ResizeObserver;
      const observer = typeof Observer === 'function' ? new Observer(measure) : null;
      observer?.observe(stage);
      observer?.observe(viewport);
      for (const row of rows) observer?.observe(row);
      onCleanup(() => {
        observer?.disconnect();
        for (const property of properties) viewport.style.removeProperty(property);
      });
    });
  }

  protected measureViewport(): void {
    const viewport = this.viewport()?.nativeElement;
    this.scrollTop.set(viewport?.scrollTop ?? 0);
    this.viewportHeight.set(viewport?.clientHeight ?? 0);
  }
  private observeViewport(): void {
    afterRenderEffect((onCleanup) => {
      const viewport = this.viewport()?.nativeElement;
      if (this.rowHeight() === null || !viewport) return;
      this.measureViewport();
      const Observer = viewport.ownerDocument.defaultView?.ResizeObserver;
      if (typeof Observer !== 'function') return;
      const observer = new Observer(() => {
        this.measureViewport();
      });
      observer.observe(viewport);
      onCleanup(() => {
        observer.disconnect();
      });
    });
  }

  private readonly chipField = viewChild<ElementRef<HTMLElement>>('chipField');
  private readonly measuredChips = viewChildren<ElementRef<HTMLElement>>('measureChip');
  private readonly measuredCounter = viewChild<ElementRef<HTMLElement>>('measureCounter');
  protected readonly visibleChipCount = signal(0);
  protected readonly firstChipLimit = signal<number | null>(null);
  protected readonly summaryChips = computed(() => this.chipLayout() === 'summary');
  private observeChipFit(): void {
    afterRenderEffect((onCleanup) => {
      const field = this.chipField()?.nativeElement;
      const input = this.search()?.nativeElement;
      const counter = this.measuredCounter()?.nativeElement;
      if (!field || !input || !counter || !this.summaryChips()) return;
      const chips = this.measuredChips().map((ref) => ref.nativeElement);
      const view = field.ownerDocument.defaultView;
      if (!view) return;
      const measure = (): void => {
        const gap = Number.parseFloat(view.getComputedStyle(field).columnGap) || 0;
        const minimumInput = Number.parseFloat(view.getComputedStyle(input).minInlineSize) || 0;
        const available = field.clientWidth - minimumInput;
        const counterWidth = counter.getBoundingClientRect().width + gap;
        let used = 0;
        let count = 0;
        for (const chip of chips) {
          const label = chip.firstElementChild;
          const clipped = label === null ? 0 : Math.max(0, label.scrollWidth - label.clientWidth);
          used += chip.getBoundingClientRect().width + clipped + gap;
          const reserved = count === chips.length - 1 ? 0 : counterWidth;
          if (used + reserved > available) break;
          count += 1;
        }
        const firstLimit = available - (chips.length > 1 ? counterWidth : 0) - gap;
        const canTruncateFirst = count === 0 && chips.length > 0 && firstLimit >= 40;
        this.firstChipLimit.set(canTruncateFirst ? firstLimit : null);
        this.visibleChipCount.set(canTruncateFirst ? 1 : count);
      };
      measure();
      const Observer = view.ResizeObserver;
      if (typeof Observer !== 'function') return;
      const observer = new Observer(measure);
      for (const element of [field, counter, ...chips]) observer.observe(element);
      onCleanup(() => {
        observer.disconnect();
      });
    });
  }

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
  protected requestData(action: 'retry' | 'more'): void {
    this.focus({ preventScroll: true });
    if (action === 'retry') this.retry.emit();
    else this.loadMore.emit();
  }

  protected removeOption(key: CollectionKey, event: MouseEvent): void {
    if (event.currentTarget === this.host.ownerDocument.activeElement)
      this.focus({ preventScroll: true });
    this.field.sync().remove(key);
  }

  protected clear(event: MouseEvent): void {
    if (event.currentTarget === this.host.ownerDocument.activeElement)
      this.focus({ preventScroll: true });
    this.field.sync().clear();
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
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  protected readonly list = viewChild<RiviniaListboxDirective<T>>('list');
  private readonly injector = inject(Injector);
  private readonly errorHandler = inject(ErrorHandler);
  private connection: ResourceHandle | undefined;
  private generation = 0;
  protected readonly ready = signal(false);
  private composing = false;
  constructor() {
    this.observeChipFit();
    this.observeViewport();
    this.observeVisibleRows();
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
            fitVisibleRows: true,
            onClose: (reason) => {
              this.dismiss(reason);
            },
            onError: (error) => {
              this.report(error);
            },
          });
          this.ready.set(true);
          this.focusOnOpen();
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
    (this.search()?.nativeElement ?? this.trigger()?.nativeElement)?.focus(options);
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
  protected openFromField(event: PointerEvent): void {
    if (
      event.button !== 0 ||
      this.disabled() ||
      this.readonly() ||
      (event.target instanceof Element && event.target.closest('button'))
    )
      return;
    if (event.target !== this.search()?.nativeElement) {
      // Prevent the native pointer focus action from undoing our input focus.
      event.preventDefault();
      this.focus({ preventScroll: true });
    }
    this.open();
  }

  protected selectCommittedText(event: Event): void {
    if (!this.field.sync().opened() && event.target instanceof HTMLInputElement)
      event.target.select();
  }
  protected compositionStart(event: CompositionEvent): void {
    this.selectCommittedText(event);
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

  private readonly search = viewChild<ElementRef<HTMLInputElement>>('search');
  protected toggle(): void {
    if (this.field.sync().opened()) this.close(false);
    else this.open();
  }
  protected triggerKey(event: KeyboardEvent): void {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      this.composing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open(event.key === 'ArrowUp' ? 'last' : 'first');
    }
  }
  protected searchKey(event: KeyboardEvent): void {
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
      this.selectCommittedText(event);
    if (event.shiftKey) return;
    const control = this.field.sync();
    if (
      event.key === 'Backspace' &&
      this.mode() === 'multiple' &&
      control.opened() &&
      !control.disabled() &&
      !control.readonly() &&
      control.query() === '' &&
      this.search()?.nativeElement.value === ''
    ) {
      const last = control.workingSelection().at(-1);
      if (last) {
        event.preventDefault();
        if (!event.repeat) control.remove(last.key);
      }
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!control.opened()) this.open(event.key === 'ArrowUp' ? 'last' : 'first');
      else control.move(event.key === 'ArrowUp' ? 'previous' : 'next');
    } else if (event.key === 'Enter' && control.opened()) {
      event.preventDefault();
      const key = control.activeKey();
      if (key !== null && control.select(key)) this.onPick();
    }
  }
  private focusOnOpen(): void {
    const search = this.search()?.nativeElement;
    if (search) search.focus({ preventScroll: true });
    else this.list()?.focus();
  }
  protected apply(): void {
    this.field.sync().apply();
    this.close(true);
  }
  protected onPick(): void {
    if (this.mode() === 'single' && this.commitMode() === 'immediate') this.close(true);
    else if (this.searchMode() !== 'none') this.field.sync().search('');
  }
}
