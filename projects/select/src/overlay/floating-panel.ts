import {
  composedParent,
  connectFixedPosition,
  createResourceScope,
  observeElementVisibility,
  raiseManualPopover,
  registerDocumentOverlay,
} from '@rivinia/core';
import type { OwnershipId, Placement, ResourceHandle } from '@rivinia/core';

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
    const syncPanelSize = (): void => {
      if (scope.disposed || !origin.isConnected) return;
      const rect = origin.getBoundingClientRect();
      const { width, height } = rect;
      if (Number.isFinite(width) && width > 0)
        panel.style.setProperty(sizingProperties[0], `${String(width)}px`);
      if (Number.isFinite(height) && height > 0)
        panel.style.setProperty(sizingProperties[1], `${String(height)}px`);
      if (options.fitVisibleRows) {
        const view = origin.ownerDocument.defaultView;
        if (!view) return;
        const viewport = view.visualViewport;
        const top = viewport?.offsetTop ?? 0;
        const bottom =
          top + (viewport?.height ?? origin.ownerDocument.documentElement.clientHeight);
        // The same 8px padding and 4px gap as Core positioning. Let Core choose the fitting side.
        const available = Math.max(0, rect.top - top - 12, bottom - rect.bottom - 12);
        const inline = Math.max(
          0,
          (viewport?.width ?? origin.ownerDocument.documentElement.clientWidth) - 16,
        );
        panel.style.setProperty(sizingProperties[2], `${String(available)}px`);
        panel.style.setProperty(sizingProperties[3], `${String(inline)}px`);
      }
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
      onError: fail,
    });
    scope.own(() => {
      position.dispose();
    });

    const view = origin.ownerDocument.defaultView;
    if (view !== null) {
      const ResizeObserverConstructor = view.ResizeObserver;
      if (typeof ResizeObserverConstructor === 'function') {
        const observer = new ResizeObserverConstructor(() => {
          if (scope.disposed) return;
          syncPanelSize();
          position.requestUpdate();
        });
        observer.observe(origin);
        if (options.fitVisibleRows) {
          for (
            let parent = composedParent(origin);
            parent !== null;
            parent = composedParent(parent)
          ) {
            if (parent.nodeType === 1) observer.observe(parent as Element);
          }
        }
        scope.own(() => {
          observer.disconnect();
        });
      } else {
        const updateSizeAndPosition = (): void => {
          if (scope.disposed) return;
          syncPanelSize();
          position.requestUpdate();
        };
        view.addEventListener('resize', updateSizeAndPosition, { passive: true });
        scope.own(() => {
          view.removeEventListener('resize', updateSizeAndPosition);
        });
      }
    }

    if (view !== null && options.fitVisibleRows) {
      const updateAvailable = (): void => {
        if (scope.disposed) return;
        syncPanelSize();
        position.requestUpdate();
      };
      const listen = (target: EventTarget, event: string, capture = false): void => {
        target.addEventListener(event, updateAvailable, { passive: true, capture });
        scope.own(() => {
          target.removeEventListener(event, updateAvailable, capture);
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
