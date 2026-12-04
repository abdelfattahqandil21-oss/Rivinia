import {
  composedParent,
  connectFixedPosition,
  createResourceScope,
  observeElementVisibility,
  raiseManualPopover,
  registerDocumentOverlay,
  resolveClippingBounds,
} from '@rivinia/core';
import type { GeometryRect, OwnershipId, Placement, ResourceHandle } from '@rivinia/core';

export type SelectCloseReason =
  'escape' | 'outside' | 'native-cancel' | 'anchor-hidden' | 'retired' | 'error';
export interface SelectFloatingPanelOptions {
  readonly origin: HTMLElement;
  readonly panel: HTMLElement;
  readonly parentId: OwnershipId | null;
  readonly scopeId?: symbol;
  readonly placement: Placement;
  readonly fitVisibleRows?: boolean;
  readonly onClose: (reason: SelectCloseReason) => void;
  readonly onError: (error: unknown) => void;
}

/** Connect only an active browser session. Core owns dismissal, positioning and visibility. */
export function connectRiviniaSelectPanel(options: SelectFloatingPanelOptions): ResourceHandle {
  const { origin, panel } = options;
  const scope = createResourceScope();
  function fail(error: unknown): void {
    try {
      scope.dispose();
    } finally {
      options.onClose('error');
      options.onError(error);
    }
  }
  try {
    raiseManualPopover(panel);

    const sizingProperties = [
      '--rv-select-panel-inline-size',
      '--rv-select-origin-block-size',
      '--rv-select-available-block-size',
      '--rv-select-available-inline-size',
    ] as const;
    const previousSizing = sizingProperties.map((property) => ({
      property,
      value: panel.style.getPropertyValue(property),
      priority: panel.style.getPropertyPriority(property),
    }));
    let currentPlacement: Placement | undefined;
    const syncPanelSize = (): void => {
      if (scope.disposed || !origin.isConnected) return;
      const rect = origin.getBoundingClientRect();
      const { width, height } = rect;
      const view = origin.ownerDocument.defaultView;
      if (view === null) return;
      const visual = view.visualViewport;
      const viewport: GeometryRect = visual
        ? { x: visual.offsetLeft, y: visual.offsetTop, width: visual.width, height: visual.height }
        : {
            x: 0,
            y: 0,
            width: origin.ownerDocument.documentElement.clientWidth,
            height: origin.ownerDocument.documentElement.clientHeight,
          };
      const bounds = resolveClippingBounds(origin, viewport);
      const leftSpace = rect.left - bounds.x - 12;
      const rightSpace = bounds.x + bounds.width - rect.right - 12;
      const topSpace = rect.top - bounds.y - 12;
      const bottomSpace = bounds.y + bounds.height - rect.bottom - 12;
      const side = currentPlacement?.split('-')[0];
      const availableInline =
        side === 'left' ? leftSpace : side === 'right' ? rightSpace : bounds.width - 16;
      const availableBlock =
        side === 'top'
          ? topSpace
          : side === 'bottom'
            ? bottomSpace
            : side === 'left' || side === 'right'
              ? bounds.height - 16
              : Math.max(topSpace, bottomSpace);
      if (availableInline <= 0 || availableBlock <= 0) {
        fail(new Error('Select panel has no usable placement space.'));
        return;
      }
      if (Number.isFinite(width) && width > 0)
        panel.style.setProperty(
          sizingProperties[0],
          `${String(Math.min(width, availableInline))}px`,
        );
      if (Number.isFinite(height) && height > 0)
        panel.style.setProperty(sizingProperties[1], `${String(height)}px`);
      panel.style.setProperty(sizingProperties[2], `${String(availableBlock)}px`);
      panel.style.setProperty(sizingProperties[3], `${String(availableInline)}px`);
    };

    syncPanelSize();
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
      parentId: options.parentId,
      ...(options.scopeId === undefined ? {} : { scopeId: options.scopeId }),
      kind: 'interactive',
      dismissOnEscape: true,
      dismissOnOutside: true,
      onDismiss: (request) => {
        if (!scope.disposed) options.onClose(request.reason);
      },
      onDispose: () => {
        if (!scope.disposed) options.onClose('retired');
      },
    });
    scope.own(() => {
      registration.dispose();
    });
    const position = connectFixedPosition({
      origin,
      panel,
      placement: options.placement,
      fallbackPlacements: ['bottom-start', 'top-start'],
      gap: 4,
      padding: 8,
      clipToOriginAncestors: true,
      onError: fail,
    });
    scope.own(() => {
      position.dispose();
    });
    currentPlacement = position.position.placement;
    const updateSizeAndPosition = (): void => {
      if (scope.disposed) return;
      try {
        syncPanelSize();
        let next = position.update();
        currentPlacement = next.placement;
        syncPanelSize();
        next = position.update();
        currentPlacement = next.placement;
      } catch (error) {
        fail(error);
      }
    };
    updateSizeAndPosition();

    const view = origin.ownerDocument.defaultView;
    if (view !== null) {
      const ResizeObserverConstructor = view.ResizeObserver;
      if (typeof ResizeObserverConstructor === 'function') {
        const observer = new ResizeObserverConstructor(updateSizeAndPosition);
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
      } else {
        view.addEventListener('resize', updateSizeAndPosition, { passive: true });
        scope.own(() => {
          view.removeEventListener('resize', updateSizeAndPosition);
        });
      }
    }

    if (view !== null) {
      const listen = (target: EventTarget, event: string, capture = false): void => {
        target.addEventListener(event, updateSizeAndPosition, { passive: true, capture });
        scope.own(() => {
          target.removeEventListener(event, updateSizeAndPosition, capture);
        });
      };
      listen(origin.ownerDocument, 'scroll', true);
      // Direct listeners also cover scroll in an open shadow tree.
      for (let parent = composedParent(origin); parent !== null; parent = composedParent(parent)) {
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
        if (!scope.disposed && (state === 'detached' || state === 'not-visible'))
          options.onClose('anchor-hidden');
      },
      onError: fail,
    });
    scope.own(() => {
      visibility.dispose();
    });
    return scope;
  } catch (error) {
    try {
      scope.dispose();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Select panel setup and cleanup failed.');
    }
    throw error;
  }
}
