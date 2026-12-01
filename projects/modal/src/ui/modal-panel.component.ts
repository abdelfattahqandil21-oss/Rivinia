import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ErrorHandler,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import {
  acquireScrollLock,
  createResourceScope,
  focusFirstEligible,
  registerDocumentOverlay,
} from '@rivinia/core';
import type { OwnershipId } from '@rivinia/core';
import { RiviniaModal } from '@rivinia/modal';
import type {
  ModalAction,
  ModalEntry,
  ModalPresentation,
  ModalReason,
  ModalTemplateContext,
} from '@rivinia/modal';

@Component({
  selector: 'rv-modal-panel',
  imports: [NgComponentOutlet, NgTemplateOutlet],
  templateUrl: './modal-panel.component.html',
  styleUrl: './modal-panel.component.css',
})
export class ModalPanelComponent {
  readonly entry = input.required<ModalEntry<ModalPresentation>>();
  protected readonly options = computed(() => this.entry().content.options);
  protected readonly body = computed(() => this.entry().content.body);
  protected readonly actions = computed(() => this.options().actions?.() ?? []);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly overlayId = signal<OwnershipId | null>(null);
  protected readonly context = computed<ModalTemplateContext>(() => ({
    $implicit: this.entry().controls,
    overlayId: this.overlayId.asReadonly(),
  }));
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private readonly modal = inject(RiviniaModal);
  private readonly errors = inject(ErrorHandler);
  private readonly life = inject(DestroyRef);
  constructor() {
    afterNextRender(() => {
      const entry = this.entry();
      const dialog = this.panel().nativeElement;
      const origin = dialog.ownerDocument.activeElement;
      const scope = createResourceScope();
      try {
        const parent = entry.parentId === null ? null : this.modal.overlayOf(entry.parentId);
        if (entry.parentId !== null && parent === null)
          throw new Error('Parent modal is not attached.');
        const lock = acquireScrollLock(dialog.ownerDocument);
        scope.own(() => {
          lock.dispose();
        });
        scope.own(() => {
          const restore = dialog.open && dialog.contains(dialog.ownerDocument.activeElement);
          if (dialog.open) dialog.close();
          if (restore && origin instanceof HTMLElement) focusFirstEligible([origin]);
        });
        dialog.showModal();
        const onKey = (event: KeyboardEvent): void => {
          if (
            event.key !== 'Escape' ||
            event.defaultPrevented ||
            event.isComposing ||
            event.repeat ||
            !(event.target instanceof Element)
          )
            return;
          const disclosure = event.target.closest('details[data-rv-modal-actions]');
          if (disclosure instanceof HTMLDetailsElement) this.closeDisclosure(event, disclosure);
        };
        dialog.addEventListener('keydown', onKey);
        scope.own(() => {
          dialog.removeEventListener('keydown', onKey);
        });
        const overlay = registerDocumentOverlay({
          panel: dialog,
          parentId: parent,
          kind: 'modal',
          nativeDialog: true,
          dismissOnEscape: this.options().closeOnEscape !== false,
          dismissOnOutside: false,
          onDismiss: (event) => {
            this.dismiss(event.reason === 'outside' ? 'backdrop' : 'escape');
          },
          onDispose: () => {
            if (!scope.disposed) this.modal.force(entry.id);
          },
        });
        scope.own(() => {
          overlay.dispose();
        });
        this.overlayId.set(overlay.id);
        this.modal.attach(entry.id, overlay.id, () => {
          scope.dispose();
        });
      } catch (error) {
        try {
          scope.dispose();
        } finally {
          this.modal.force(entry.id);
        }
        this.errors.handleError(error);
      }
    });
    this.life.onDestroy(() => {
      this.modal.force(this.entry().id);
    });
  }
  private backdropStart: { id: number; x: number; y: number } | null = null;
  private outside(event: PointerEvent): boolean {
    const dialog = this.panel().nativeElement;
    const rect = dialog.getBoundingClientRect();
    return (
      event.target === dialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    );
  }
  protected startBackdrop(event: PointerEvent): void {
    this.backdropStart = null;
    if (
      this.options().closeOnBackdrop !== true ||
      event.defaultPrevented ||
      !event.isPrimary ||
      event.button !== 0 ||
      !this.outside(event) ||
      this.panel().nativeElement.querySelector(':popover-open') !== null
    )
      return;
    this.backdropStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }
  protected endBackdrop(event: PointerEvent): void {
    const start = this.backdropStart;
    this.backdropStart = null;
    if (
      start !== null &&
      start.id === event.pointerId &&
      event.isPrimary &&
      event.button === 0 &&
      !event.defaultPrevented &&
      this.outside(event) &&
      Math.hypot(start.x - event.clientX, start.y - event.clientY) <= 10 &&
      this.panel().nativeElement.querySelector(':popover-open') === null
    )
      this.dismiss('backdrop');
  }
  protected trackBackdrop(event: PointerEvent): void {
    const start = this.backdropStart;
    if (
      start !== null &&
      start.id === event.pointerId &&
      Math.hypot(start.x - event.clientX, start.y - event.clientY) > 10
    )
      this.backdropStart = null;
  }
  protected cancelBackdrop(): void {
    this.backdropStart = null;
  }
  protected dismiss(reason: ModalReason): void {
    this.entry()
      .controls.dismiss(reason)
      .catch((error: unknown) => {
        this.errors.handleError(error);
      });
  }
  protected run(action: ModalAction, disclosure?: HTMLDetailsElement): void {
    if (action.disabled === true || this.busy() || this.entry().controls.pending()) return;
    if (disclosure !== undefined) {
      disclosure.open = false;
      disclosure.querySelector('summary')?.focus();
    }
    this.busy.set(true);
    this.failed.set(false);
    let operation: void | Promise<void>;
    try {
      operation = action.onPress();
    } catch {
      this.busy.set(false);
      this.failed.set(true);
      return;
    }
    Promise.resolve(operation).then(
      () => {
        if (!this.life.destroyed) this.busy.set(false);
      },
      () => {
        if (!this.life.destroyed) {
          this.busy.set(false);
          this.failed.set(true);
        }
      },
    );
  }
  protected closeDisclosure(event: Event, disclosure: HTMLDetailsElement): void {
    if (!disclosure.open) return;
    event.preventDefault();
    event.stopPropagation();
    disclosure.open = false;
    disclosure.querySelector('summary')?.focus();
  }
}
