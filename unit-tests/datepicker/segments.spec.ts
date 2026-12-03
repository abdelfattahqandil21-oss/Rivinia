import { describe, expect, it } from 'vitest';
import {
  matchesLayout,
  replaceSegment,
  segmentBounds,
  segmentLayout,
} from '../../projects/datepicker/src/primitives/segments';
describe('segmented numeric input', () => {
  it('supports formats and repeated range endpoints', () => {
    const layout = segmentLayout('dd/MM/yyyy – yyyy-MM-dd');
    expect(layout?.segments.map((p) => p.token)).toEqual(['dd', 'MM', 'yyyy', 'yyyy', 'MM', 'dd']);
    if (!layout) throw new Error('missing layout');
    expect(matchesLayout('03/12/2026 – 2027-01-30', layout)).toBe(true);
    expect(matchesLayout('٠٣/١٢/٢٠٢٦ – 2027-01-30', layout)).toBe(true);
  });
  it('keeps quoted literals and rejects variable-width periods', () => {
    expect(segmentLayout("yyyy-MM-dd 'at' HH:mm")?.mask).toBe('yyyy-MM-dd at HH:mm');
    expect(segmentLayout('hh:mm a')).toBeNull();
  });
  it('replaces only the requested field and rejects separator mismatches', () => {
    const layout = segmentLayout('dd/MM/yyyy');
    if (!layout) throw new Error('missing layout');
    const part = layout.segments[1];
    if (!part) throw new Error('missing segment');
    expect(replaceSegment('03/12/2026', part, '01')).toBe('03/01/2026');
    expect(matchesLayout('03-12-2026', layout)).toBe(false);
    expect(segmentBounds('MM')).toEqual([1, 12]);
  });
});
