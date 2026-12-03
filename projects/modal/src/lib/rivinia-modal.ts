import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  InjectionToken,
  PLATFORM_ID,
  Service,
  computed,
  inject,
  isSignal,
  signal,
} from '@angular/core';
import type { Signal, TemplateRef, Type } from '@angular/core';
import { composedContains } from '@rivinia/core';
import type { OwnershipId } from '@rivinia/core';
import { createModalManager } from './modal-manager';
import type { ModalControls, ModalOptions, ModalRef, ModalSize } from './modal-types';

export type ModalValue<T> = T | Signal<T>;
export type ModalScroll = 'body' | 'dialog' | 'custom';
/** Consumer-owned loading presentation; false restores content. */
export type ModalLoading = false | 'backdrop' | 'skeleton' | 'spinner' | 'overlay' | 'custom';
export type ModalInactive = 'keep' | 'hide' | 'dim';
/** Scoped View Transitions are opt-in; CSS is the cross-browser fallback. */
export type ModalMotion = 'css' | 'view-transition' | 'none';
/** Optional convenience renderer. Never required for projected or custom footer content. */
export interface ModalAction {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly visible?: boolean;
  readonly placement?: 'footer' | 'menu';
  readonly appearance?: 'primary' | 'secondary' | 'danger' | 'ghost';
  readonly onPress: () => void | Promise<void>;
}
export interface ModalTemplateContext<T = unknown> {
  readonly $implicit: ModalControls<T>;
  readonly overlayId: Signal<OwnershipId | null>;
  readonly active: Signal<boolean>;
  readonly maximized: Signal<boolean>;
  readonly maximize: () => void;
  readonly restore: () => void;
}
export const MODAL_CONTEXT = new InjectionToken<ModalTemplateContext>('Rivinia modal context');
/** Caller supplies its result type; component and caller must agree on it. */
export function injectModal<T = unknown>(): ModalTemplateContext<T> {
  return inject(MODAL_CONTEXT);
}
export type ModalContent =
  | { readonly kind: 'template'; readonly template: TemplateRef<ModalTemplateContext> }
  | {
      readonly kind: 'component';
      readonly component: Type<unknown>;
      readonly inputs?: Record<string, unknown>;
    };
export interface ModalOpenOptions extends ModalOptions {
  readonly title?: string;
  readonly description?: string;
  readonly ariaLabel?: string;
  readonly role?: 'dialog' | 'alertdialog';
  readonly size?: ModalSize;
  readonly width?: string;
  readonly height?: string;
  readonly maxWidth?: string;
  readonly maxHeight?: string;
  readonly scroll?: ModalScroll;
  readonly maximizable?: boolean;
  readonly fullscreenOnMobile?: boolean;
  readonly inactive?: ModalInactive;
  readonly motion?: ModalMotion;
  readonly panelClass?: string;
  readonly closeOnEscape?: boolean;
  readonly closeOnBackdrop?: boolean;
  readonly showClose?: boolean;
  readonly showHeader?: boolean;
  readonly initialFocus?: string;
  readonly closeLabel?: string;
  readonly maximizeLabel?: string;
  readonly restoreLabel?: string;
  readonly moreLabel?: string;
  readonly actionErrorLabel?: string;
  readonly loading?: ModalValue<ModalLoading>;
  readonly loadingLabel?: string;
  readonly loadingTemplate?: TemplateRef<ModalTemplateContext>;
  readonly loadFailed?: Signal<boolean>;
  readonly loadErrorLabel?: string;
  readonly header?: TemplateRef<ModalTemplateContext>;
  readonly headerContent?: TemplateRef<ModalTemplateContext>;
  readonly footer?: TemplateRef<ModalTemplateContext>;
  readonly overlay?: TemplateRef<ModalTemplateContext>;
  readonly actions?: Signal<readonly ModalAction[]>;
}
export interface ModalPresentation {
  readonly body: ModalValue<ModalContent | null>;
  readonly options: ModalValue<ModalOpenOptions>;
  readonly origin: Element | null;
  readonly accessibleName: string;
}
export function resolveModalValue<T>(value: ModalValue<T>): T {
  return isSignal(value) ? value() : value;
}
interface LazyTicket {
  finish?: (component: Type<unknown> | null) => void;
}
function observeLazy(loader: () => Promise<Type<unknown>>, ticket: LazyTicket): void {
  Promise.resolve()
    .then(loader)
    .then(
      (component) => {
        ticket.finish?.(component);
      },
      () => {
        ticket.finish?.(null);
      },
    );
}
@Service()
export class RiviniaModal {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly manager = createModalManager<ModalPresentation>();
  private readonly overlays = new Map<
    OwnershipId,
    { overlay: OwnershipId; panel?: HTMLDialogElement }
  >();
  private hosted = false;
  readonly entries = this.manager.entries;
  readonly activeId = computed(() => this.entries().at(-1)?.id ?? null);
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.manager.destroy();
    });
  }
  /** Open an existing Angular template or component. No domain data mapping. */
  open<T = unknown>(
    body: TemplateRef<ModalTemplateContext> | Type<unknown>,
    options: ModalOpenOptions & { readonly inputs?: Record<string, unknown> },
  ): ModalRef<T> {
    return this.openModal<T>(
      typeof body === 'function'
        ? {
            kind: 'component',
            component: body,
            ...(options.inputs === undefined ? {} : { inputs: options.inputs }),
          }
        : { kind: 'template', template: body },
      options,
    );
  }
  openModal<T = unknown>(
    body: ModalValue<ModalContent | null>,
    options: ModalValue<ModalOpenOptions>,
  ): ModalRef<T> {
    if (!this.browser || !this.hosted) throw new Error('A mounted browser modal host is required.');
    const initial = resolveModalValue(options);
    const accessibleName = initial.ariaLabel?.trim() || initial.title?.trim();
    if (!accessibleName) throw new Error('A modal accessible name is required.');
    const origin = this.document.activeElement;
    let parentId = initial.parentId;
    // Explicit null means independent root; omitted parent is discovered from the actual origin.
    if (parentId === undefined && origin !== null) {
      for (const [id, registration] of [...this.overlays].reverse()) {
        if (registration.panel && composedContains(registration.panel, origin)) {
          parentId = id;
          break;
        }
      }
    }
    return this.manager.open<T>(
      { body, options, origin, accessibleName },
      { ...initial, parentId: parentId ?? null },
    );
  }
  /** Open immediately with a loading shell. Late imports cannot resurrect retired entries. */
  openLazy<T = unknown>(
    loader: () => Promise<Type<unknown>>,
    options: ModalOpenOptions & { readonly inputs?: Record<string, unknown> },
  ): ModalRef<T> {
    const body = signal<ModalContent | null>(null);
    const requestedLoading = resolveModalValue(options.loading ?? 'skeleton');
    const loadFailed = signal(false);
    const importing = signal(true);
    const loading = computed<ModalLoading>(() => {
      if (loadFailed()) return false;
      const requested = resolveModalValue(options.loading ?? false);
      if (importing()) return requested === false ? requestedLoading || 'skeleton' : requested;
      // Static mode is only the import presentation; a consumer signal retains ownership.
      return isSignal(options.loading) ? requested : false;
    });
    const ref = this.openModal<T>(body, { ...options, loading, loadFailed });
    const ticket: LazyTicket = {};
    ticket.finish = (component) => {
      if (component === null) loadFailed.set(true);
      else
        body.set({
          kind: 'component',
          component,
          ...(options.inputs === undefined ? {} : { inputs: options.inputs }),
        });
      importing.set(false);
      delete ticket.finish;
    };
    this.manager.attach(ref.id, () => {
      delete ticket.finish;
    });
    observeLazy(loader, ticket);
    return ref;
  }
  connectHost(): () => void {
    if (this.hosted) throw new Error('Only one host per modal manager is supported.');
    this.hosted = true;
    return () => {
      this.hosted = false;
      this.manager.clear();
    };
  }
  /** UI attachment owns its document registration and optional exit transition. */
  attach(
    id: OwnershipId,
    overlay: OwnershipId,
    cleanup: () => void,
    panel?: HTMLDialogElement,
    beforeRetire?: () => Promise<void>,
  ): boolean {
    this.overlays.set(id, { overlay, ...(panel === undefined ? {} : { panel }) });
    return this.manager.attach(
      id,
      () => {
        this.overlays.delete(id);
        cleanup();
      },
      beforeRetire,
    );
  }
  overlayOf(id: OwnershipId): OwnershipId | null {
    return this.overlays.get(id)?.overlay ?? null;
  }
  force(id: OwnershipId): boolean {
    return this.manager.force(id);
  }
}
