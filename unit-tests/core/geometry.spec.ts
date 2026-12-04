import { describe, expect, it } from 'vitest';
import { computePosition } from '../../projects/core/src/public-api';
import type { Placement, PositionOptions } from '../../projects/core/src/public-api';

const base: PositionOptions = {
  anchor: { x: 40, y: 40, width: 20, height: 10 },
  panel: { width: 10, height: 6 },
  bounds: { x: 0, y: 0, width: 100, height: 100 },
  placement: 'bottom',
};

const placements: readonly [Placement, number, number][] = [
  ['top', 45, 34],
  ['top-start', 40, 34],
  ['top-end', 50, 34],
  ['bottom', 45, 50],
  ['bottom-start', 40, 50],
  ['bottom-end', 50, 50],
  ['left', 30, 42],
  ['left-start', 30, 40],
  ['left-end', 30, 44],
  ['right', 60, 42],
  ['right-start', 60, 40],
  ['right-end', 60, 44],
];

describe('pure geometry', () => {
  it.each(placements)('positions %s', (placement, x, y) => {
    expect(computePosition({ ...base, placement })).toMatchObject({ x, y, placement, fits: true });
  });

  it('reverses horizontal logical alignment in RTL only', () => {
    expect(computePosition({ ...base, placement: 'bottom-start', direction: 'rtl' }).x).toBe(50);
    expect(computePosition({ ...base, placement: 'bottom-end', direction: 'rtl' }).x).toBe(40);
    expect(computePosition({ ...base, placement: 'right-start', direction: 'rtl' }).y).toBe(40);
  });

  it('preserves fractional positions and explicit zero spacing', () => {
    expect(
      computePosition({ ...base, anchor: { ...base.anchor, x: 40.25 }, gap: 0.5 }),
    ).toMatchObject({ x: 45.25, y: 50.5 });
  });

  it('selects the first fitting fallback', () => {
    expect(
      computePosition({
        ...base,
        anchor: { ...base.anchor, y: 90 },
        fallbackPlacements: ['top', 'left'],
      }),
    ).toMatchObject({ placement: 'top', fits: true });
  });

  it('clamps only the cross axis within padded bounds', () => {
    expect(
      computePosition({
        ...base,
        anchor: { ...base.anchor, x: -3 },
        placement: 'bottom-start',
        padding: 4,
      }),
    ).toMatchObject({ x: 4, y: 50, fits: true });
  });

  it('reports oversized overflow without resizing', () => {
    expect(computePosition({ ...base, panel: { width: 120, height: 6 } })).toMatchObject({
      x: 0,
      fits: false,
      overflow: { right: 20 },
    });
  });

  it('falls back to the opposite side before choosing an oversized placement', () => {
    expect(computePosition({ ...base, anchor: { ...base.anchor, y: 95 }, gap: 2 })).toMatchObject({
      y: 87,
      placement: 'top',
      fits: true,
    });
  });

  it('chooses the most usable side when no candidate fits and keeps preference on ties', () => {
    const panel = { width: 100, height: 80 };
    expect(
      computePosition({ ...base, panel, fallbackPlacements: ['top', 'right'] }).placement,
    ).toBe('bottom');
    expect(
      computePosition({ ...base, panel, placement: 'top', fallbackPlacements: ['bottom'] })
        .placement,
    ).toBe('bottom');
    expect(
      computePosition({
        ...base,
        panel,
        anchor: { ...base.anchor, y: 45 },
        placement: 'top',
        fallbackPlacements: ['bottom'],
      }).placement,
    ).toBe('top');
    expect(
      computePosition({
        ...base,
        anchor: { x: 45, y: 15, width: 10, height: 10 },
        placement: 'top',
        panel: { width: 200, height: 200 },
        bounds: { x: 0, y: 0, width: 100, height: 100 },
      }).placement,
    ).toBe('bottom');
  });

  it('rejects invalid geometry and impossible padding', () => {
    expect(() => computePosition({ ...base, gap: -1 })).toThrow(RangeError);
    expect(() => computePosition({ ...base, padding: 51 })).toThrow(RangeError);
    expect(() =>
      computePosition({ ...base, panel: { width: Number.POSITIVE_INFINITY, height: 1 } }),
    ).toThrow(RangeError);
  });
});
