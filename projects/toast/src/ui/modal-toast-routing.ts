import { createResourceScope, observeActiveNativeModal, raiseManualPopover } from '@rivinia/core';
import type { ResourceHandle } from '@rivinia/core';

/** Move one existing UI host, never the manager or a copied Angular view.
 * A viewport declared inside a dialog remains local to that dialog.
 * Global notifications retain their application lifetime across modal changes.
 */
export function connectToastModalRouting(
  host: HTMLElement,
  panel: HTMLElement,
  onMove: () => boolean,
): ResourceHandle {
  const scope = createResourceScope();
  const document = host.ownerDocument;
  if (!host.isConnected || host.closest('dialog') !== null) return scope;
  const home = document.createComment('rv-toast-viewport-home');
  host.before(home);
  let destination: HTMLDialogElement | null = null;
  const restore = (): void => {
    if (home.isConnected) home.after(host);
  };
  // Cleanup runs after subscription disposal. Restore to the declaration site
  // while still connected; never resurrect a removed view after owner destruction.
  scope.own(() => {
    if (host.isConnected && home.isConnected && host.previousSibling !== home) {
      if (panel.matches(':popover-open')) panel.hidePopover();
      restore();
    }
    home.remove();
  });
  try {
    const subscription = observeActiveNativeModal(document, (dialog) => {
      if (dialog === destination || !home.isConnected) return;
      destination = dialog;
      const wasOpen = panel.matches(':popover-open');
      if (wasOpen) panel.hidePopover();
      if (dialog === null) restore();
      else dialog.append(host);
      // Physical reparenting can drop browser hover/focus. Release those pause
      // reasons only; remaining time, explicit pause, identity and actions survive.
      const hasItems = onMove();
      if (host.isConnected && (wasOpen || hasItems)) raiseManualPopover(panel);
    });
    scope.own(() => {
      subscription.dispose();
    });
  } catch (error) {
    scope.dispose();
    throw error;
  }
  return scope;
}
