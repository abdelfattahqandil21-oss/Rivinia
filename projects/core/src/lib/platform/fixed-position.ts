import {
  assertAxisAligned,
  elementAncestors,
  measureInsetMapping,
  resolveClippingBounds,
} from './coordinate-context';
import type { InsetMapping } from './coordinate-context';
import { computePosition } from './compute-position';
import type { GeometryRect, PositionOptions, PositionResult } from './compute-position';
import { createResourceScope } from '../resources/resource-scope';
import type { ResourceHandle } from '../resources/resource-scope';
import { scheduleAnimationFrame } from '../resources/scheduling';

export interface FixedPositionOptions extends Omit<PositionOptions, 'anchor' | 'panel' | 'bounds'> {
  readonly origin: Element;
  readonly panel: HTMLElement;
  readonly getBounds?: () => GeometryRect;
  readonly coordinateMode?: 'viewport' | 'calibrated';
  readonly clipToOriginAncestors?: boolean;
  readonly onError: (error: unknown) => void;
}

export interface FixedPositionHandle extends ResourceHandle {
  readonly position: PositionResult;
  update(): PositionResult;
  requestUpdate(): void;
}

interface PositionActions {
  update(): PositionResult;
  requestUpdate(): void;
  dispose(): void;
}

interface PositionPublication {
  readonly handle: FixedPositionHandle;
  publish(position: PositionResult): void;
  retire(): void;
}

function copyPosition(position: PositionResult): PositionResult {
  return { ...position, overflow: { ...position.overflow } };
}

/** Retain only the last value snapshot after terminal cleanup. */
function createPositionPublication(
  initial: PositionResult,
  actions: PositionActions | undefined,
): PositionPublication {
  let latest = copyPosition(initial);
  return {
    handle: {
      get disposed() {
        return actions === undefined;
      },
      get position() {
        return copyPosition(latest);
      },
      update() {
        if (actions === undefined) throw new Error('Positioning connection is disposed.');
        return copyPosition(actions.update());
      },
      requestUpdate() {
        actions?.requestUpdate();
      },
      dispose() {
        const current = actions;
        actions = undefined;
        current?.dispose();
      },
    },
    publish(position) {
      latest = copyPosition(position);
    },
    retire() {
      actions = undefined;
    },
  };
}

const connectedPanels = new WeakSet<HTMLElement>();
const ownedStyles = ['left', 'top', 'right', 'bottom'] as const;

function nonDefault(
  style: CSSStyleDeclaration,
  property: string,
  defaults: readonly string[],
): boolean {
  const value = style.getPropertyValue(property).trim();
  return value !== '' && !defaults.includes(value);
}

function changesFixedContext(style: CSSStyleDeclaration): boolean {
  return (
    ['transform', 'translate', 'rotate', 'scale', 'perspective', 'filter', 'backdrop-filter'].some(
      (property) => nonDefault(style, property, ['none']),
    ) ||
    nonDefault(style, 'zoom', ['1', 'normal', '100%']) ||
    nonDefault(style, 'contain', ['none', 'style', 'size', 'inline-size']) ||
    nonDefault(style, 'container-type', ['normal']) ||
    nonDefault(style, 'content-visibility', ['visible']) ||
    nonDefault(style, 'will-change', ['auto'])
  );
}

function viewportBounds(view: Window, document: Document): GeometryRect {
  const viewport = view.visualViewport;
  return viewport
    ? {
        x: viewport.offsetLeft,
        y: viewport.offsetTop,
        width: viewport.width,
        height: viewport.height,
      }
    : {
        x: 0,
        y: 0,
        width: document.documentElement.clientWidth,
        height: document.documentElement.clientHeight,
      };
}

/** Connect a caller-styled fixed panel in layout viewport CSS coordinates. */
export function connectFixedPosition(options: FixedPositionOptions): FixedPositionHandle {
  const { origin, panel } = options;
  const document = panel.ownerDocument;
  const ownerView = document.defaultView;
  if (
    ownerView === null ||
    !origin.isConnected ||
    !panel.isConnected ||
    origin.ownerDocument !== document ||
    origin === panel
  ) {
    throw new Error(
      'Fixed positioning requires distinct connected elements in one browser document.',
    );
  }
  const view = ownerView;
  if (connectedPanels.has(panel)) throw new Error('Panel already has a positioning connection.');
  if (typeof view.ResizeObserver !== 'function')
    throw new Error('ResizeObserver is required for automatic positioning.');
  const originAncestors = elementAncestors(origin);
  const panelAncestors = elementAncestors(panel);
  const scope = createResourceScope();
  let pending: ResourceHandle | undefined;
  let mapping: InsetMapping | undefined;

  function checkAncestors(element: Element, expected: readonly Element[]): void {
    const current = elementAncestors(element);
    if (
      current.length !== expected.length ||
      current.some((item, index) => item !== expected[index])
    ) {
      throw new Error('Element ancestry changed; reconnect positioning.');
    }
  }

  function measure(): PositionResult {
    if (
      scope.disposed ||
      !origin.isConnected ||
      !panel.isConnected ||
      origin.ownerDocument !== document ||
      panel.ownerDocument !== document
    ) {
      throw new Error('Positioning connection is no longer active.');
    }
    checkAncestors(origin, originAncestors);
    checkAncestors(panel, panelAncestors);
    const style = view.getComputedStyle(panel);
    if (
      style.position !== 'fixed' ||
      style.display === 'none' ||
      changesFixedContext(style) ||
      ['margin-top', 'margin-right', 'margin-bottom', 'margin-left'].some((key) =>
        nonDefault(style, key, ['0px', '0']),
      ) ||
      (options.coordinateMode !== 'calibrated' &&
        panelAncestors.some((element) => changesFixedContext(view.getComputedStyle(element))))
    ) {
      throw new Error('Unsupported fixed positioning context.');
    }
    if (options.coordinateMode === 'calibrated') {
      assertAxisAligned(view, panelAncestors);
      mapping = measureInsetMapping(panel);
    }
    const anchor = origin.getBoundingClientRect();
    const rect = panel.getBoundingClientRect();
    const available = options.getBounds?.() ?? viewportBounds(view, document);
    const bounds =
      options.clipToOriginAncestors === true ? resolveClippingBounds(origin, available) : available;
    return computePosition({
      ...options,
      anchor,
      panel: rect,
      bounds,
      direction:
        options.direction ?? (view.getComputedStyle(origin).direction === 'rtl' ? 'rtl' : 'ltr'),
    });
  }

  function apply(result: PositionResult): PositionResult {
    if (scope.disposed) throw new Error('Positioning connection is disposed.');
    panel.style.setProperty('right', 'auto');
    panel.style.setProperty('bottom', 'auto');
    const x = mapping === undefined ? result.x : (result.x - mapping.x) / mapping.scaleX;
    const y = mapping === undefined ? result.y : (result.y - mapping.y) / mapping.scaleY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Non-finite fixed insets.');
    panel.style.setProperty('left', `${String(x)}px`);
    panel.style.setProperty('top', `${String(y)}px`);
    if (mapping !== undefined) {
      const actual = panel.getBoundingClientRect();
      if (
        ![actual.x, actual.y, actual.width, actual.height].every(Number.isFinite) ||
        Math.abs(actual.x - result.x) > 0.5 ||
        Math.abs(actual.y - result.y) > 0.5 ||
        Math.abs(actual.width - mapping.width) > 0.05 ||
        Math.abs(actual.height - mapping.height) > 0.05
      )
        throw new Error('Calibrated insets did not reach the requested viewport position.');
    }
    return result;
  }

  function releaseAfterFailure(error: unknown): unknown {
    try {
      scope.dispose();
    } catch (cleanupError) {
      return new AggregateError([error, cleanupError], 'Positioning and cleanup failed.');
    }
    return error;
  }

  const original = ownedStyles.map((property) => ({
    property,
    value: panel.style.getPropertyValue(property),
    priority: panel.style.getPropertyPriority(property),
  }));
  connectedPanels.add(panel);
  scope.own(() => {
    connectedPanels.delete(panel);
  });
  scope.own(() => {
    for (const { property, value, priority } of original) {
      if (value === '') panel.style.removeProperty(property);
      else panel.style.setProperty(property, value, priority);
    }
  });
  let position: PositionResult;
  function update(): PositionResult {
    try {
      pending?.dispose();
      pending = undefined;
      position = apply(measure());
      publication.publish(position);
      return position;
    } catch (error) {
      throw releaseAfterFailure(error);
    }
  }
  function requestUpdate(): void {
    if (scope.disposed || pending !== undefined) return;
    try {
      pending = scheduleAnimationFrame(scope, view, () => {
        pending = undefined;
        try {
          update();
        } catch (error) {
          options.onError(error);
        }
      });
    } catch (error) {
      options.onError(releaseAfterFailure(error));
    }
  }
  function listen(target: EventTarget, name: string): void {
    target.addEventListener(name, requestUpdate, { passive: true });
    scope.own(() => {
      target.removeEventListener(name, requestUpdate);
    });
  }
  try {
    position = apply(measure());
    const observer = new view.ResizeObserver(requestUpdate);
    scope.own(() => {
      observer.disconnect();
    });
    observer.observe(origin);
    observer.observe(panel);

    // Observe direction only while an automatic-direction connection is active.
    if (options.direction === undefined) {
      const directionObserver = new view.MutationObserver(requestUpdate);
      scope.own(() => {
        directionObserver.disconnect();
      });
      for (const element of new Set([origin, ...originAncestors])) {
        directionObserver.observe(element, {
          attributes: true,
          attributeFilter: ['dir'],
        });
      }
    }
    for (const element of new Set([...originAncestors, ...panelAncestors])) {
      observer.observe(element);
      listen(element, 'scroll');
    }
    listen(document, 'scroll');
    listen(view, 'scroll');
    listen(view, 'resize');
    const viewport = view.visualViewport;
    if (viewport) {
      listen(viewport, 'scroll');
      listen(viewport, 'resize');
    }
  } catch (error) {
    throw releaseAfterFailure(error);
  }
  const publication = createPositionPublication(position, {
    update,
    requestUpdate,
    dispose() {
      scope.dispose();
    },
  });
  scope.own(() => {
    publication.retire();
  });
  return publication.handle;
}
