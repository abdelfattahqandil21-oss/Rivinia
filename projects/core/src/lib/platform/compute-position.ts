export interface GeometryRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface GeometrySize {
  readonly width: number;
  readonly height: number;
}

export type PlacementSide = 'top' | 'bottom' | 'left' | 'right';
export type PlacementAlignment = 'start' | 'end';
export type Placement = PlacementSide | `${PlacementSide}-${PlacementAlignment}`;

export interface PositionOptions {
  readonly anchor: GeometryRect;
  readonly panel: GeometrySize;
  readonly bounds: GeometryRect;
  readonly placement: Placement;
  readonly fallbackPlacements?: readonly Placement[];
  readonly direction?: 'ltr' | 'rtl';
  readonly gap?: number;
  readonly padding?: number;
}

export interface PositionOverflow {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface PositionResult {
  readonly x: number;
  readonly y: number;
  readonly placement: Placement;
  readonly overflow: PositionOverflow;
  readonly fits: boolean;
}

function finite(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError('Geometry must be finite.');
  return value;
}

function nonNegative(value: number): number {
  if (finite(value) < 0) throw new RangeError('Geometry size or spacing must be non-negative.');
  return value;
}

function validateRect(rect: GeometryRect): void {
  finite(rect.x);
  finite(rect.y);
  finite(rect.x + nonNegative(rect.width));
  finite(rect.y + nonNegative(rect.height));
}

function clampCrossAxis(value: number, min: number, max: number, size: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max - size));
}

function aligned(
  start: number,
  span: number,
  size: number,
  align: PlacementAlignment | undefined,
  reverse: boolean,
): number {
  if (align === undefined) return start + (span - size) / 2;
  return (align === 'start') !== reverse ? start : start + span - size;
}

function resolveSide(placement: Placement): PlacementSide {
  if (placement === 'top' || placement.startsWith('top-')) return 'top';
  if (placement === 'bottom' || placement.startsWith('bottom-')) return 'bottom';
  if (placement === 'left' || placement.startsWith('left-')) return 'left';
  return 'right';
}

function alignment(placement: Placement): PlacementAlignment | undefined {
  return placement.endsWith('-start') ? 'start' : placement.endsWith('-end') ? 'end' : undefined;
}

function opposite(placement: Placement): Placement {
  const side = resolveSide(placement);
  const flipped =
    side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : side === 'left' ? 'right' : 'left';
  const align = alignment(placement);
  return align === undefined ? flipped : `${flipped}-${align}`;
}

function availableArea(
  placement: Placement,
  anchor: GeometryRect,
  bounds: GeometryRect,
  gap: number,
) {
  const side = resolveSide(placement);
  const sideSpace =
    side === 'top'
      ? anchor.y - bounds.y - gap
      : side === 'bottom'
        ? bounds.y + bounds.height - anchor.y - anchor.height - gap
        : side === 'left'
          ? anchor.x - bounds.x - gap
          : bounds.x + bounds.width - anchor.x - anchor.width - gap;
  const crossSpace = side === 'top' || side === 'bottom' ? bounds.width : bounds.height;
  return Math.max(0, sideSpace) * Math.max(0, crossSpace);
}

function candidate(
  options: PositionOptions,
  placement: Placement,
  bounds: GeometryRect,
  gap: number,
): PositionResult {
  const { anchor, panel } = options;
  const side = resolveSide(placement);
  const align = placement.endsWith('-start')
    ? 'start'
    : placement.endsWith('-end')
      ? 'end'
      : undefined;
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  let x: number;
  let y: number;
  if (side === 'top' || side === 'bottom') {
    x = clampCrossAxis(
      aligned(anchor.x, anchor.width, panel.width, align, options.direction === 'rtl'),
      bounds.x,
      right,
      panel.width,
    );
    y = side === 'top' ? anchor.y - gap - panel.height : anchor.y + anchor.height + gap;
  } else {
    x = side === 'left' ? anchor.x - gap - panel.width : anchor.x + anchor.width + gap;
    y = clampCrossAxis(
      aligned(anchor.y, anchor.height, panel.height, align, false),
      bounds.y,
      bottom,
      panel.height,
    );
  }
  finite(x);
  finite(y);
  const overflow = {
    top: Math.max(0, finite(bounds.y - y)),
    right: Math.max(0, finite(finite(x + panel.width) - right)),
    bottom: Math.max(0, finite(finite(y + panel.height) - bottom)),
    left: Math.max(0, finite(bounds.x - x)),
  };
  return {
    x,
    y,
    placement,
    overflow,
    fits:
      overflow.top === 0 && overflow.right === 0 && overflow.bottom === 0 && overflow.left === 0,
  };
}

function score(result: PositionResult): number {
  const { top, right, bottom, left } = result.overflow;
  return finite(top + right + bottom + left);
}

export function computePosition(options: PositionOptions): PositionResult {
  validateRect(options.anchor);
  validateRect(options.bounds);
  nonNegative(options.panel.width);
  nonNegative(options.panel.height);
  const gap = nonNegative(options.gap ?? 0);
  const padding = nonNegative(options.padding ?? 0);
  const { bounds } = options;
  if (padding > bounds.width / 2 || padding > bounds.height / 2) {
    throw new RangeError('Padding exceeds available geometry.');
  }
  const padded = {
    x: bounds.x + padding,
    y: bounds.y + padding,
    width: bounds.width - 2 * padding,
    height: bounds.height - 2 * padding,
  };
  validateRect(padded);
  const oppositePlacement = opposite(options.placement);
  const sides: readonly PlacementSide[] = ['top', 'bottom', 'left', 'right'];
  const alternatives = sides
    .map((side): Placement => {
      const align = alignment(options.placement);
      return align === undefined ? side : `${side}-${align}`;
    })
    .filter((placement) => placement !== options.placement && placement !== oppositePlacement)
    .sort(
      (left, right) =>
        availableArea(right, options.anchor, padded, gap) -
        availableArea(left, options.anchor, padded, gap),
    );
  const placements = [
    options.placement,
    oppositePlacement,
    ...(options.fallbackPlacements ?? []),
    ...alternatives,
  ].filter((placement, index, all) => all.indexOf(placement) === index);
  const results = placements.map((placement) => candidate(options, placement, padded, gap));
  const preferred = results[0];
  if (preferred === undefined) throw new Error('Position calculation requires a candidate.');
  if (preferred.fits) return preferred;
  const flipped = results[1];
  if (flipped?.fits) return flipped;
  const fitting = results.find((result) => result.fits);
  if (fitting !== undefined) return fitting;
  return results.reduce((best, next) => {
    const nextSpace = availableArea(next.placement, options.anchor, padded, gap);
    const bestSpace = availableArea(best.placement, options.anchor, padded, gap);
    return nextSpace > bestSpace || (nextSpace === bestSpace && score(next) < score(best))
      ? next
      : best;
  });
}
