/** Explicit native top-layer presentation; caller owns lifetime and interaction policy. */
export function raiseManualPopover(panel: HTMLElement): void {
  if (!panel.isConnected || panel.ownerDocument.defaultView === null) {
    throw new Error('Manual popover must belong to a connected browser document.');
  }
  if (
    panel.popover !== 'manual' ||
    typeof panel.showPopover !== 'function' ||
    typeof panel.hidePopover !== 'function'
  ) {
    throw new Error('Native manual popover presentation is unavailable.');
  }
  if (panel.matches(':popover-open')) panel.hidePopover();
  panel.showPopover();
}
