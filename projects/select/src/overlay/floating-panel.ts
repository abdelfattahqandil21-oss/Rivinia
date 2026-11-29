import {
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
    ] as const;
    const previousSizing = sizingProperties.map((property) => ({
      property,
      value: panel.style.getPropertyValue(property),
      priority: panel.style.getPropertyPriority(property),
    }));
    const syncPanelSize = (): void => {
      if (scope.disposed || !origin.isConnected) return;
      const { width, height } = origin.getBoundingClientRect();
      if (Number.isFinite(width) && width > 0)
        panel.style.setProperty(sizingProperties[0], `${String(width)}px`);
      if (Number.isFinite(height) && height > 0)
        panel.style.setProperty(sizingProperties[1], `${String(height)}px`);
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
