import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ErrorHandler,
  Injector,
  afterNextRender,
  afterRenderEffect,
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
import { RiviniaModal, MODAL_CONTEXT, resolveModalValue } from '@rivinia/modal';
import type {
  ModalAction,
  ModalEntry,
  ModalPresentation,
  ModalReason,
  ModalTemplateContext,
} from '@rivinia/modal';

let nextDescription = 0;

interface ScopedModalTransition {
  readonly finished: Promise<void>;
  readonly ready: Promise<void>;
  readonly updateCallbackDone: Promise<void>;
  skipTransition(): void;
}
type ScopedModalHost = HTMLElement & {
  startViewTransition?: (update: () => void | Promise<void>) => ScopedModalTransition;
};

@Component({
  selector: 'rv-modal-panel',
  imports: [NgComponentOutlet, NgTemplateOutlet],
  templateUrl: './modal-panel.component.html',
  styleUrl: './modal-panel.component.css',
})
export class ModalPanelComponent {
  readonly entry = input.required<ModalEntry<ModalPresentation>>();
  protected readonly options = computed(() => resolveModalValue(this.entry().content.options));
  protected readonly body = computed(() => resolveModalValue(this.entry().content.body));
  protected readonly loading = computed(() => resolveModalValue(this.options().loading ?? false));
  protected readonly actions = computed(() =>
    (this.options().actions?.() ?? []).filter((action) => action.visible !== false),
  );
  protected readonly directActions = computed(() =>
    this.actions().filter(
      (action) =>
        action.placement === 'footer' ||
        (action.placement === undefined && this.actions().length === 1),
    ),
  );
  protected readonly menuActions = computed(() =>
    this.actions().filter(
      (action) =>
        action.placement === 'menu' ||
        (action.placement === undefined && this.actions().length > 1),
    ),
  );
  protected readonly maximized = signal(false);
  protected readonly closing = signal(false);
  protected readonly active = computed(() => this.modal.activeId() === this.entry().id);
  protected readonly descriptionId = `rv-modal-description-${String(++nextDescription)}`;
  protected readonly maximize = () => {
    this.resize(true);
  };
  protected readonly restore = () => {
    this.resize(false);
  };
  protected readonly backdropLoading = computed(() => this.loading() === 'backdrop');
  protected readonly revealed = signal(false);
  protected readonly coveredContent = computed(() => this.loading() === 'overlay');
  private resizeTransition: ScopedModalTransition | undefined;
  private resizeRevision = 0;
  private finishResize: (() => void) | undefined;

  private resize(value: boolean): void {
    if (value === this.maximized()) return;
    const revision = ++this.resizeRevision;
    this.resizeTransition?.skipTransition();
    this.finishResize?.();
    const dialog = this.panel().nativeElement;
    const shell: ScopedModalHost | null = dialog.querySelector<HTMLElement>('.rv-modal-shell');
    const view = dialog.ownerDocument.defaultView;
    const apply = () => {
      if (!this.life.destroyed && revision === this.resizeRevision && !this.closing())
        this.maximized.set(value);
    };
    // Never start a document-wide transition over a native dialog or owned popover.
    if (
      this.options().motion !== 'view-transition' ||
      !this.active() ||
      this.loading() !== false ||
      !dialog.open ||
      !view ||
      view.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !shell?.startViewTransition ||
      dialog.querySelector(':popover-open') ||
      view.getComputedStyle(dialog).getPropertyValue('--rv-modal-motion-enabled').trim() !== '1'
    ) {
      apply();
      return;
    }
    const transition = shell.startViewTransition;
    try {
      const running = transition.call(shell, () => {
        apply();
        if (this.life.destroyed || revision !== this.resizeRevision) return;
        return new Promise<void>((resolve) => {
          const complete = () => {
            view.clearTimeout(timer);
            render.destroy();
            if (this.finishResize === complete) this.finishResize = undefined;
            resolve();
          };
          const timer = view.setTimeout(complete, 300);
          this.finishResize = complete;
          const render = afterNextRender(complete, { injector: this.parentInjector });
        });
      });
      this.resizeTransition = running;
      // Skipping a scoped transition rejects ready; observe all browser promises.
      running.ready.catch(() => {
        /* CSS fallback is already applied by settlement. */
      });
      running.updateCallbackDone.catch(() => {
        /* finished handles the fallback. */
      });
      // A skipped/failed transition must not drop the requested state change.
      const settle = () => {
        if (this.resizeTransition === running) this.resizeTransition = undefined;
        apply();
      };
      running.finished.then(settle, settle);
    } catch {
      apply();
    }
  }
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly overlayId = signal<OwnershipId | null>(null);
  protected readonly context = computed<ModalTemplateContext>(() => ({
    $implicit: this.entry().controls,
    overlayId: this.overlayId.asReadonly(),
    active: this.active,
    maximized: this.maximized.asReadonly(),
    maximize: this.maximize,
    restore: this.restore,
  }));
  private readonly parentInjector = inject(Injector);
  protected readonly contentInjector = computed(() =>
    Injector.create({
      parent: this.parentInjector,
      providers: [{ provide: MODAL_CONTEXT, useValue: this.context() }],
    }),
  );
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private readonly modal = inject(RiviniaModal);
  private readonly errors = inject(ErrorHandler);
  private readonly life = inject(DestroyRef);
  constructor() {
    afterNextRender(() => {
      const entry = this.entry();
      const dialog = this.panel().nativeElement;
      const origin = entry.content.origin;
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
          const active = dialog.ownerDocument.activeElement;
          const restore =
            dialog.open && (dialog.contains(active) || active === dialog.ownerDocument.body);
          if (dialog.open) dialog.close();
          if (restore && origin instanceof HTMLElement) focusFirstEligible([origin]);
        });
        dialog.showModal();
        const initial = this.options().initialFocus;
        if (initial) {
          const target = dialog.querySelector(initial);
          if (target instanceof HTMLElement) focusFirstEligible([target], dialog);
        }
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
          dismissOnEscape: true,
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
        this.modal.attach(
          entry.id,
          overlay.id,
          () => {
            scope.dispose();
          },
          dialog,
          async () => {
            if (!dialog.open || scope.disposed) return;
            const view = dialog.ownerDocument.defaultView;
            if (!view || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const style = view.getComputedStyle(dialog);
            if (style.getPropertyValue('--rv-modal-motion-enabled').trim() !== '1') return;
            if (this.options().motion === 'none') return;
            ++this.resizeRevision;
            this.resizeTransition?.skipTransition();
            this.finishResize?.();
            this.closing.set(true);
            this.backdropStart = null;
            // Set the DOM state synchronously; the Angular binding reflects the same state.
            dialog.setAttribute('data-closing', '');
            const shell = dialog.querySelector<HTMLElement>('.rv-modal-shell');
            shell?.setAttribute('inert', '');
            dialog.querySelector('.rv-modal-preloading')?.setAttribute('inert', '');
            const exitName =
              view.getComputedStyle(dialog).getPropertyValue('--rv-modal-exit-name').trim() ||
              'rv-modal-exit';
            // Flush styles and await only the CSS exit animation, not the spinner,
            // consumer animations, or a routed notification. Always bound retirement.
            const animations = dialog
              .getAnimations()
              .filter(
                (animation) => 'animationName' in animation && animation.animationName === exitName,
              );
            if (animations.length === 0) return;
            let timer = 0;
            let finish: (() => void) | undefined;
            const timeout = new Promise<void>((resolve) => {
              finish = resolve;
              timer = view.setTimeout(resolve, 2000);
            });
            const cleanup = scope.own(() => {
              for (const animation of animations) animation.cancel();
              view.clearTimeout(timer);
              finish?.();
            });
            try {
              await Promise.race([
                Promise.allSettled(animations.map((animation) => animation.finished)),
                timeout,
              ]);
            } finally {
              cleanup.dispose();
            }
          },
        );
      } catch (error) {
        try {
          scope.dispose();
        } finally {
          this.modal.force(entry.id);
        }
        this.errors.handleError(error);
      }
    });
    // When a blocking presentation hides the focused control, move focus only
    // inside the same active dialog. Never steal focus from routed Toast or a child.
    let previousLoading: ReturnType<typeof this.loading> | undefined;
    afterRenderEffect(() => {
      const current = this.loading();
      if (previousLoading === undefined) {
        previousLoading = current;
        return;
      }
      if (current === previousLoading) return;
      const wasLoading = previousLoading;
      previousLoading = current;
      this.revealed.set(current === false);
      const dialog = this.panel().nativeElement;
      if (!dialog.open || !this.active() || this.closing()) return;
      const focused = dialog.ownerDocument.activeElement;
      if (
        focused &&
        focused !== dialog &&
        focused !== dialog.ownerDocument.body &&
        !focused.closest('[hidden], [inert]')
      )
        return;
      const selector = current === 'backdrop' ? '.rv-modal-preloading' : '.rv-modal-shell';
      const target = dialog.querySelector<HTMLElement>(selector);
      const candidates = target
        ? Array.from(
            target.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
            ),
          )
        : [];
      if (target) {
        const configured = this.options().initialFocus;
        const initial =
          configured && current === false && wasLoading !== false
            ? target.querySelector<HTMLElement>(configured)
            : null;
        focusFirstEligible([...(initial ? [initial] : []), ...candidates, target], dialog);
      }
    });
    this.life.onDestroy(() => {
      ++this.resizeRevision;
      this.resizeTransition?.skipTransition();
      this.finishResize?.();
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
      this.panel().nativeElement.querySelector(':popover-open:not([data-rv-passive-overlay])') !==
        null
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
      this.panel().nativeElement.querySelector(':popover-open:not([data-rv-passive-overlay])') ===
        null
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
    if (reason === 'escape' && this.options().closeOnEscape === false) return;
    this.entry()
      .controls.dismiss(reason)
      .catch((error: unknown) => {
        this.errors.handleError(error);
      });
  }
  protected run(action: ModalAction, disclosure?: HTMLDetailsElement): void {
    if (
      !this.active() ||
      this.closing() ||
      action.disabled === true ||
      this.busy() ||
      this.entry().controls.pending()
    )
      return;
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
