import { describe, expect, it } from 'vitest';
import { computePosition } from '../../projects/core/src/public-api';
import type {
  Placement,
  PositionOptions,
  PositionResult,
} from '../../projects/core/src/public-api';

const placements: Placement[] = [
  'top',
  'top-start',
  'top-end',
  'bottom',
  'bottom-start',
  'bottom-end',
  'left',
  'left-start',
  'left-end',
  'right',
  'right-start',
  'right-end',
];

// Independent reference: derive alignment from endpoints and choose the preferred side,
// its opposite, then the candidate with the largest usable side area.
function reference(options: PositionOptions): PositionResult {
  const { anchor, panel, bounds } = options;
  const gap = options.gap ?? 0;
  const pad = options.padding ?? 0;
  const left = bounds.x + pad;
  const right = bounds.x + bounds.width - pad;
  const top = bounds.y + pad;
  const bottom = bounds.y + bounds.height - pad;
  function cross(
    start: number,
    end: number,
    minimum: number,
    maximum: number,
    size: number,
    startAligned: boolean,
    endAligned: boolean,
  ): number {
    const preferred = startAligned ? start : endAligned ? end - size : (start + end - size) / 2;
    if (size > maximum - minimum) return minimum;
    if (preferred < minimum) return minimum;
    if (preferred + size > maximum) return maximum - size;
    return preferred;
  }
  function candidate(placement: Placement): PositionResult {
    const vertical = placement.startsWith('top') || placement.startsWith('bottom');
    const start = placement.endsWith('-start');
    const end = placement.endsWith('-end');
    const rtl = options.direction === 'rtl';
    const x = vertical
      ? cross(
          anchor.x,
          anchor.x + anchor.width,
          left,
          right,
          panel.width,
          rtl ? end : start,
          rtl ? start : end,
        )
      : placement.startsWith('left')
        ? anchor.x - panel.width - gap
        : anchor.x + anchor.width + gap;
    const y = vertical
      ? placement.startsWith('top')
        ? anchor.y - panel.height - gap
        : anchor.y + anchor.height + gap
      : cross(anchor.y, anchor.y + anchor.height, top, bottom, panel.height, start, end);
    const overflow = {
      top: Math.max(top - y, 0),
      right: Math.max(x + panel.width - right, 0),
      bottom: Math.max(y + panel.height - bottom, 0),
      left: Math.max(left - x, 0),
    };
    return {
      x,
      y,
      placement,
      overflow,
      fits: Object.values(overflow).every((value) => value === 0),
    };
  }
  const score = (result: PositionResult): number =>
    result.overflow.top + result.overflow.right + result.overflow.bottom + result.overflow.left;
  const side = (placement: Placement): string =>
    placement.startsWith('top')
      ? 'top'
      : placement.startsWith('bottom')
        ? 'bottom'
        : placement.startsWith('left')
          ? 'left'
          : 'right';
  const opposite = (placement: Placement): Placement => {
    const resolved = side(placement);
    const flipped =
      resolved === 'top'
        ? 'bottom'
        : resolved === 'bottom'
          ? 'top'
          : resolved === 'left'
            ? 'right'
            : 'left';
    const align = placement.endsWith('-start')
      ? '-start'
      : placement.endsWith('-end')
        ? '-end'
        : '';
    return `${flipped}${align}` as Placement;
  };
  const space = (placement: Placement): number => {
    const resolved = side(placement);
    const extent =
      resolved === 'top'
        ? anchor.y - top - gap
        : resolved === 'bottom'
          ? bottom - anchor.y - anchor.height - gap
          : resolved === 'left'
            ? anchor.x - left - gap
            : right - anchor.x - anchor.width - gap;
    return (
      Math.max(0, extent) *
      (resolved === 'top' || resolved === 'bottom'
        ? Math.max(0, right - left)
        : Math.max(0, bottom - top))
    );
  };
  const preferred = options.placement;
  const flipped = opposite(preferred);
  const align = preferred.endsWith('-start') ? '-start' : preferred.endsWith('-end') ? '-end' : '';
  const automatic = placements
    .filter((placement) => placement.endsWith(align))
    .filter((placement) => placement !== preferred && placement !== flipped)
    .sort((a, b) => space(b) - space(a));
  const ordered = [preferred, flipped, ...(options.fallbackPlacements ?? []), ...automatic].filter(
    (placement, index, all) => all.indexOf(placement) === index,
  );
  const results = ordered.map(candidate);
  if (results[0].fits) return results[0];
  if (results[1].fits) return results[1];
  const fitting = results.find((result) => result.fits);
  if (fitting) return fitting;
  return results.reduce((best, next) =>
    space(next.placement) > space(best.placement) ||
    (space(next.placement) === space(best.placement) && score(next) < score(best))
      ? next
      : best,
  );
}

function randomSource(seed: number): (max: number) => number {
  let state = seed;
  return (max) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * max);
  };
}

const base: PositionOptions = {
  anchor: { x: 90, y: 80, width: 25, height: 20 },
  panel: { width: 40, height: 30 },
  bounds: { x: 0, y: 0, width: 200, height: 180 },
  placement: 'bottom-start',
  gap: 4,
  padding: 8,
};

describe('pure geometry hardening', () => {
  it.each([17, 2026, 97421])(
    'GEO-H01: matches independent candidate model and translation invariants for seed %i',
    (seed) => {
      const random = randomSource(seed);
      for (let step = 0; step < 2000; step++) {
        const bounds = {
          x: (random(800) - 400) / 4,
          y: (random(800) - 400) / 4,
          width: random(1600) / 4,
          height: random(1600) / 4,
        };
        const anchor = {
          x: bounds.x + (random(2400) - 400) / 4,
          y: bounds.y + (random(2400) - 400) / 4,
          width: random(600) / 4,
          height: random(600) / 4,
        };
        const panel = { width: random(2400) / 4, height: random(2400) / 4 };
        const placement = placements.at(random(placements.length));
        if (placement === undefined) throw new Error('Missing placement');
        const options: PositionOptions = {
          anchor,
          panel,
          bounds,
          placement,
          fallbackPlacements: placements.filter((item) => item !== placement && random(2) === 0),
          direction: random(2) === 0 ? 'ltr' : 'rtl',
          gap: random(80) / 4,
          padding: (Math.min(bounds.width, bounds.height) * random(5)) / 8,
        };
        const result = computePosition(options);
        expect(result).toEqual(reference(options));
        const dx = -137.25;
        const dy = 63.5;
        const moved = computePosition({
          ...options,
          anchor: { ...anchor, x: anchor.x + dx, y: anchor.y + dy },
          bounds: { ...bounds, x: bounds.x + dx, y: bounds.y + dy },
        });
        expect(moved).toEqual({ ...result, x: result.x + dx, y: result.y + dy });
      }
    },
  );
  it('GEO-H02: supports zero-size rectangles and exact padding boundary', () => {
    const options: PositionOptions = {
      anchor: { x: -20, y: -20, width: 0, height: 0 },
      panel: { width: 0, height: 0 },
      bounds: { x: -30, y: -30, width: 20, height: 20 },
      padding: 10,
      gap: 0,
      placement: 'bottom',
    };
    expect(computePosition(options)).toEqual({
      x: -20,
      y: -20,
      placement: 'bottom',
      overflow: { top: 0, right: 0, bottom: 0, left: 0 },
      fits: true,
    });
  });
  it('GEO-H03: mirrors horizontal logical alignment without reversing physical vertical sides', () => {
    for (const placement of placements) {
      const ltr = computePosition({ ...base, placement, direction: 'ltr' });
      const mirrored = placement.endsWith('-start')
        ? placement.replace('-start', '-end')
        : placement.endsWith('-end')
          ? placement.replace('-end', '-start')
          : placement;
      const opposite = placements.find((item) => item === mirrored);
      if (opposite === undefined) throw new Error('Missing mirrored placement');
      const vertical = placement.startsWith('top') || placement.startsWith('bottom');
      const rtl = computePosition({
        ...base,
        placement: vertical ? opposite : placement,
        direction: 'rtl',
      });
      expect(rtl).toEqual({ ...ltr, placement: vertical ? opposite : placement });
    }
  });
  it('GEO-H04: rejects non-finite derived edges, negative sizes and invalid spacing', () => {
    const invalid: PositionOptions[] = [
      { ...base, anchor: { ...base.anchor, x: Number.MAX_VALUE, width: Number.MAX_VALUE } },
      { ...base, bounds: { ...base.bounds, y: Number.MAX_VALUE, height: Number.MAX_VALUE } },
      { ...base, panel: { width: -1, height: 20 } },
      { ...base, gap: -1 },
      { ...base, gap: Infinity },
      { ...base, padding: NaN },
      { ...base, padding: 91 },
    ];
    for (const options of invalid) expect(() => computePosition(options)).toThrow(RangeError);
  });
});
