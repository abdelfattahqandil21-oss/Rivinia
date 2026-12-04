import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ErrorHandler,
  computed,
  signal,
  afterRenderEffect,
  inject,
  input,
  output,
  viewChild,
  untracked,
} from '@angular/core';
import {
  composedParent,
  connectFixedPosition,
  createResourceScope,
  observeElementVisibility,
  raiseManualPopover,
  registerDocumentOverlay,
  resolveClippingBounds,
} from '@rivinia/core';
import type { FixedPositionHandle, GeometryRect, Placement, ResourceScope } from '@rivinia/core';
import type { PickerErrorContext } from './picker-base';
import type { PickerLabels } from './labels';
import { localizeDigits } from './labels';
import { segmentLayout, matchesLayout } from './segments';
import { SegmentEditor } from './segment-editor';
import { NgTemplateOutlet } from '@angular/common';
import type { TemplateRef } from '@angular/core';
@Component({
  selector: 'rv-picker-shell',
  imports: [NgTemplateOutlet],
  templateUrl: './picker-shell.component.html',
  styleUrl: './picker-shell.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickerShellComponent {
  readonly controlId = input.required<string>();
  readonly label = input.required<string>();
  readonly words = input.required<PickerLabels>();
  readonly text = input('');
  readonly placeholder = input('');
  readonly inputMode = input<'text' | 'numeric'>('text');
  readonly direction = input<'ltr' | 'rtl'>('ltr');
  readonly disabled = input(false);
  readonly readonly = input(false);
  readonly editable = input(true);
  readonly required = input(false);
  readonly clearable = input(false);
  readonly invalid = input(false);
  readonly opened = input(false);
  readonly panelClass = input('');
  readonly motion = input<'css' | 'none'>('css');
  readonly mobilePresentation = input<'popup' | 'sheet'>('popup');
  readonly applyMode = input(false);
  readonly valid = input(true);
  readonly pickerIcon = input<TemplateRef<unknown> | null>(null);
  readonly clearIcon = input<TemplateRef<unknown> | null>(null);
  readonly iconKind = input<'date' | 'time' | 'datetime' | 'range'>('date');
  readonly segmented = input(true);
  readonly showFormatHint = input(false);
  readonly autoAdvance = input(true);
  readonly segmentPattern = input('');
  readonly formatHint = input('');
  readonly locale = input('en-US');
  readonly numberingSystem = input('latn');
  readonly constraintError = input(false);
  readonly validationContext = input<PickerErrorContext | null>(null);
  readonly errorTemplate = input<TemplateRef<PickerErrorContext> | null>(null);
  readonly showErrors = input(true);
  readonly editing = signal(false);
  readonly submitted = signal(false);
  readonly exposeInvalid = computed(() => this.invalid() && (!this.editing() || this.submitted()));
  readonly showError = computed(() => this.showErrors() && this.exposeInvalid());
  readonly layout = computed(() =>
    this.segmented() ? segmentLayout(this.segmentPattern()) : null,
  );
  readonly hint = computed(() => this.placeholder() || this.formatHint());
  readonly errorMessage = computed(() =>
    this.constraintError()
      ? (this.words().constraintInvalid ??
        (new Intl.Locale(this.locale()).language === 'ar'
          ? 'القيمة خارج القيود المسموح بها'
          : 'Value is outside the allowed constraints'))
      : this.words().invalid,
  );
  readonly displayedError = computed<PickerErrorContext>(
    () =>
      this.validationContext() ?? {
        $implicit: this.errorMessage(),
        message: this.errorMessage(),
        code: 'invalid',
      },
  );
  private readonly segments = new SegmentEditor();
  private tabEntryPending = false;
  readonly open = output();
  readonly cancelRequested = output();
  readonly apply = output();
  readonly clear = output();
  readonly edit = output<string>();
  readonly commit = output();
  readonly touch = output();
  private readonly origin = viewChild.required<ElementRef<HTMLElement>>('origin');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly errors = inject(ErrorHandler);
  private session: ResourceScope | undefined;
  private restore = true;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.disconnect(false);
    });
    afterRenderEffect(() => {
      const open = this.opened();
      const blocked = this.disabled() || this.readonly();
      untracked(() => {
        if (open && !blocked) this.connect();
        else {
          this.disconnect(this.restore);
          this.restore = true;
          if (open && blocked) this.cancelRequested.emit();
        }
      });
    });
  }
  toggle(): void {
    if (this.disabled() || this.readonly()) return;
    if (this.opened()) this.cancelRequested.emit();
    else this.open.emit();
  }
  onInput(event: Event): void {
    this.tabEntryPending = false;
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.segments.reset();
      this.submitted.set(false);
      this.edit.emit(target.value);
    }
  }
  onFocus(event: FocusEvent): void {
    this.tabEntryPending = true;
    this.editing.set(true);
    this.submitted.set(false);
    const el = event.target,
      layout = this.layout();
    if (el instanceof HTMLInputElement && layout && !el.readOnly) {
      // Preserve native full-field selection (autofill, full replacement and paste).
      const original = el.value;
      queueMicrotask(() => {
        if (
          !el.isConnected ||
          el.ownerDocument.activeElement !== el ||
          el.value !== original ||
          el.readOnly ||
          el.disabled
        )
          return;
        if (!el.value || el.selectionStart !== el.selectionEnd || !matchesLayout(el.value, layout))
          return;
        this.segments.activate(el, layout);
        this.segments.select(el, layout, 0);
      });
    }
  }
  onClick(event: MouseEvent): void {
    this.tabEntryPending = false;
    const el = event.target,
      layout = this.layout();
    if (el instanceof HTMLInputElement && layout && !el.readOnly && event.detail === 1 && el.value)
      this.segments.activate(el, layout);
  }
  onBeforeInput(event: Event): void {
    if (
      !(event instanceof InputEvent) ||
      event.isComposing ||
      event.inputType !== 'insertText' ||
      !event.data ||
      !event.cancelable
    )
      return;
    const el = event.target;
    if (el instanceof HTMLInputElement && this.segmentKey(el, event.data, false))
      event.preventDefault();
  }
  private segmentKey(el: HTMLInputElement, key: string, shift: boolean): boolean {
    const layout = this.layout();
    if (!layout || el.readOnly || el.disabled) return false;
    // An empty input remains empty until a real segment edit; do not insert a mask during focus.
    if (!el.value && (/^[0-9٠-٩۰-۹]$/.test(key) || key === 'ArrowUp' || key === 'ArrowDown')) {
      this.segments.activate(el, layout);
    }
    return this.segments.handle(
      el,
      layout,
      key,
      shift,
      (text) => localizeDigits(text, this.locale(), this.numberingSystem()),
      (text) => {
        this.submitted.set(false);
        this.edit.emit(text);
      },
      this.autoAdvance(),
    );
  }
  onKey(event: KeyboardEvent): void {
    this.tabEntryPending = false;
    if (event.key === 'Enter') {
      event.preventDefault();
      this.submitted.set(true);
      if (this.opened()) {
        if (this.valid()) this.apply.emit();
      } else this.commit.emit();
      return;
    }
    if (event.key === 'ArrowDown' && event.altKey) {
      event.preventDefault();
      if (!this.opened()) this.open.emit();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const el = event.target;
    if (el instanceof HTMLInputElement && this.segmentKey(el, event.key, event.shiftKey))
      event.preventDefault();
  }
  /** Tab keyup reaches the newly focused field after the browser's native focus selection.
   * Internal segment navigation has already cleared tabEntryPending in onKey.
   * Do not touch native select-all on programmatic focus, paste or full replacement.
   */
  onKeyUp(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !this.tabEntryPending) return;
    this.tabEntryPending = false;
    const el = event.target;
    const layout = this.layout();
    if (
      !(el instanceof HTMLInputElement) ||
      !layout ||
      el.disabled ||
      el.readOnly ||
      el.ownerDocument.activeElement !== el ||
      !el.value ||
      !matchesLayout(el.value, layout)
    )
      return;
    this.segments.select(el, layout, event.shiftKey ? layout.segments.length - 1 : 0);
  }
  blur(event: FocusEvent): void {
    this.tabEntryPending = false;
    const el = event.target,
      layout = this.layout();
    if (el instanceof HTMLInputElement && layout && el.value === layout.mask && !this.text())
      el.value = '';
    this.editing.set(false);
    this.submitted.set(true);
    this.segments.reset();
    this.commit.emit();
    this.touch.emit();
  }
  private connect(): void {
    if (this.session) return;
    const panel = this.panel().nativeElement;
    const origin = this.origin().nativeElement;
    if (!panel.ownerDocument.defaultView) return;
    const scope = createResourceScope();
    this.session = scope;
    const sizingProperties = [
      '--rv-datepicker-available-inline-size',
      '--rv-datepicker-available-block-size',
    ] as const;
    const previousSizing = sizingProperties.map((property) => ({
      property,
      value: panel.style.getPropertyValue(property),
      priority: panel.style.getPropertyPriority(property),
    }));
    let position: FixedPositionHandle | undefined;
    const fail = (error: unknown): void => {
      this.restore = false;
      this.disconnect(false);
      this.cancelRequested.emit();
      this.errors.handleError(error);
    };
    try {
      raiseManualPopover(panel);
      const syncSizing = (placement?: Placement): void => {
        const view = origin.ownerDocument.defaultView;
        if (scope.disposed || view === null || !origin.isConnected) return;
        const visual = view.visualViewport;
        const viewport: GeometryRect = visual
          ? {
              x: visual.offsetLeft,
              y: visual.offsetTop,
              width: visual.width,
              height: visual.height,
            }
          : {
              x: 0,
              y: 0,
              width: origin.ownerDocument.documentElement.clientWidth,
              height: origin.ownerDocument.documentElement.clientHeight,
            };
        const bounds = resolveClippingBounds(origin, viewport);
        const rect = origin.getBoundingClientRect();
        const top = rect.top - bounds.y - 12;
        const bottom = bounds.y + bounds.height - rect.bottom - 12;
        const side = (placement ?? position?.position.placement)?.split('-')[0];
        const availableBlock =
          side === 'top' || side === 'bottom'
            ? side === 'top'
              ? top
              : bottom
            : bounds.height - 16;
        const availableInline =
          side === 'left'
            ? rect.left - bounds.x - 12
            : side === 'right'
              ? bounds.x + bounds.width - rect.right - 12
              : bounds.width - 16;
        if (availableBlock <= 0 || availableInline <= 0) {
          fail(new Error('Datepicker has no usable placement space.'));
          return;
        }
        const inlineSize = `${String(availableInline)}px`;
        const blockSize = `${String(availableBlock)}px`;
        if (panel.style.getPropertyValue(sizingProperties[0]) !== inlineSize)
          panel.style.setProperty(sizingProperties[0], inlineSize);
        if (panel.style.getPropertyValue(sizingProperties[1]) !== blockSize)
          panel.style.setProperty(sizingProperties[1], blockSize);
      };
      syncSizing();
      scope.own(() => {
        for (const { property, value, priority } of previousSizing) {
          if (value) panel.style.setProperty(property, value, priority);
          else panel.style.removeProperty(property);
        }
      });
      scope.own(() => {
        if (panel.matches(':popover-open')) panel.hidePopover();
      });
      const registration = registerDocumentOverlay({
        panel,
        origin,
        parentId: null,
        kind: 'interactive',
        dismissOnEscape: true,
        dismissOnOutside: true,
        onDismiss: (request) => {
          this.restore = request.reason === 'escape';
          this.cancelRequested.emit();
        },
        onDispose: () => {
          if (!scope.disposed) {
            this.restore = false;
            this.cancelRequested.emit();
          }
        },
      });
      scope.own(() => {
        registration.dispose();
      });
      if (
        this.mobilePresentation() !== 'sheet' ||
        !panel.ownerDocument.defaultView.matchMedia('(max-width:480px)').matches
      ) {
        position = connectFixedPosition({
          origin,
          panel,
          placement: 'bottom-start',
          fallbackPlacements: ['top-start'],
          direction: this.direction(),
          gap: 4,
          padding: 8,
          clipToOriginAncestors: true,
          onError: fail,
        });
        scope.own(() => {
          position?.dispose();
        });
        syncSizing(position.position.placement);
        position.update();
      }
      const updateSizingAndPosition = (): void => {
        if (scope.disposed) return;
        try {
          syncSizing(position?.position.placement);
          const next = position?.update();
          if (next !== undefined) {
            syncSizing(next.placement);
            position?.update();
          }
        } catch (error) {
          fail(error);
        }
      };
      const view = origin.ownerDocument.defaultView;
      if (view !== null) {
        if (typeof view.ResizeObserver === 'function') {
          const observer = new view.ResizeObserver(updateSizingAndPosition);
          observer.observe(origin);
          for (
            let parent = composedParent(origin);
            parent !== null;
            parent = composedParent(parent)
          ) {
            if (parent.nodeType === 1) observer.observe(parent as Element);
          }
          scope.own(() => {
            observer.disconnect();
          });
        }
        const listen = (target: EventTarget, name: string, capture = false): void => {
          target.addEventListener(name, updateSizingAndPosition, { passive: true, capture });
          scope.own(() => {
            target.removeEventListener(name, updateSizingAndPosition, capture);
          });
        };
        listen(origin.ownerDocument, 'scroll', true);
        for (
          let parent = composedParent(origin);
          parent !== null;
          parent = composedParent(parent)
        ) {
          if (parent.nodeType === 1) listen(parent, 'scroll');
        }
        listen(view, 'resize');
        listen(view, 'scroll');
        if (view.visualViewport) {
          listen(view.visualViewport, 'resize');
          listen(view.visualViewport, 'scroll');
        }
      }
      const visibility = observeElementVisibility({
        element: origin,
        onChange: (state) => {
          if (state === 'not-visible' || state === 'detached') {
            this.restore = false;
            this.cancelRequested.emit();
          }
        },
        onError: fail,
      });
      scope.own(() => {
        visibility.dispose();
      });
      panel.focus({ preventScroll: true });
    } catch (error) {
      fail(error);
    }
  }
  private disconnect(restore: boolean): void {
    const current = this.session;
    this.session = undefined;
    if (!current) return;
    current.dispose();
    if (restore) {
      const trigger = this.trigger().nativeElement;
      if (trigger.isConnected && !trigger.disabled) trigger.focus({ preventScroll: true });
    }
  }
}
