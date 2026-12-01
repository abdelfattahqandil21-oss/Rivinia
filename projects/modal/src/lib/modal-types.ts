import type { DestroyRef, Signal } from '@angular/core';
import type { OwnershipId } from '@rivinia/core';

export type ModalReason = 'escape' | 'backdrop' | 'button' | 'program' | 'system';
export type ModalResult<T> =
  | { readonly status: 'confirmed'; readonly value: T }
  | { readonly status: 'cancelled' | 'dismissed'; readonly reason: ModalReason }
  | { readonly status: 'owner-destroyed' };
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full' | 'auto';
export type ModalGuard = (context: {
  readonly id: OwnershipId;
  readonly reason: ModalReason;
  readonly intent: 'confirmed' | 'cancelled' | 'dismissed';
}) => boolean | Promise<boolean>;
export interface ModalOptions {
  readonly parentId?: OwnershipId;
  readonly owner?: DestroyRef;
  readonly guards?: readonly ModalGuard[];
  readonly descendantPolicy?: 'close-with-parent' | 'prevent-parent-close';
}
export interface ModalControls {
  readonly id: OwnershipId;
  readonly pending: Signal<boolean>;
  readonly cancel: (reason?: ModalReason) => Promise<boolean>;
  readonly dismiss: (reason?: ModalReason) => Promise<boolean>;
}
export interface ModalRef<T> extends ModalControls {
  readonly result: Promise<ModalResult<T>>;
  readonly confirm: (value: T) => Promise<boolean>;
}
export interface ModalEntry<C> {
  readonly id: OwnershipId;
  readonly parentId: OwnershipId | null;
  readonly content: C;
  readonly controls: ModalControls;
}
export interface ModalManager<C> {
  readonly entries: Signal<readonly ModalEntry<C>[]>;
  readonly open: <T>(content: C, options?: ModalOptions) => ModalRef<T>;
  readonly attach: (id: OwnershipId, cleanup: () => void) => boolean;
  readonly force: (id: OwnershipId) => boolean;
  readonly clear: () => void;
  readonly destroy: () => void;
}
