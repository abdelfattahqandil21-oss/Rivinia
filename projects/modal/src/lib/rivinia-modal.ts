import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, Service, inject } from '@angular/core';
import type { Signal, TemplateRef, Type } from '@angular/core';
import type { OwnershipId } from '@rivinia/core';
import { createModalManager } from './modal-manager';
import type { ModalControls, ModalOptions, ModalRef, ModalSize } from './modal-types';

export interface ModalAction {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly appearance?: 'primary' | 'secondary' | 'danger';
  readonly onPress: () => void | Promise<void>;
}
export interface ModalTemplateContext {
  readonly $implicit: ModalControls;
  readonly overlayId: Signal<OwnershipId | null>;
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
  readonly ariaLabel?: string;
  readonly size?: ModalSize;
  readonly closeOnEscape?: boolean;
  readonly closeOnBackdrop?: boolean;
  readonly showClose?: boolean;
  readonly closeLabel?: string;
  readonly moreLabel?: string;
  readonly actionErrorLabel?: string;
  readonly footer?: TemplateRef<ModalTemplateContext>;
  readonly actions?: Signal<readonly ModalAction[]>;
}
export interface ModalPresentation {
  readonly body: ModalContent;
  readonly options: ModalOpenOptions;
}
@Service()
export class RiviniaModal {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly manager = createModalManager<ModalPresentation>();
  private readonly overlays = new Map<OwnershipId, OwnershipId>();
  private hosted = false;
  readonly entries = this.manager.entries;
  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.manager.destroy();
    });
  }
  openModal<T>(body: ModalContent, options: ModalOpenOptions): ModalRef<T> {
    if (!this.browser || !this.hosted) throw new Error('A mounted browser modal host is required.');
    if (!options.title?.trim() && !options.ariaLabel?.trim())
      throw new Error('A modal accessible name is required.');
    return this.manager.open<T>({ body, options: { ...options } }, options);
  }
  /** Host lifecycle; consumers normally use openModal and the typed reference. */
  connectHost(): () => void {
    if (this.hosted) throw new Error('Only one host per modal manager is supported.');
    this.hosted = true;
    return () => {
      this.hosted = false;
      this.manager.clear();
    };
  }
  attach(id: OwnershipId, overlay: OwnershipId, cleanup: () => void): boolean {
    this.overlays.set(id, overlay);
    return this.manager.attach(id, () => {
      this.overlays.delete(id);
      cleanup();
    });
  }
  overlayOf(id: OwnershipId): OwnershipId | null {
    return this.overlays.get(id) ?? null;
  }
  force(id: OwnershipId): boolean {
    return this.manager.force(id);
  }
}
