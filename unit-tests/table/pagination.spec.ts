import { describe, expect, it } from 'vitest';
import {
  createTablePageTokens,
  resolveTablePageSizeOptions,
} from '../../projects/table/src/ui/table-pagination';

describe('table pagination presentation', () => {
  it('returns every page when the result set is short', () => {
    expect(createTablePageTokens(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('adds a trailing ellipsis when the current page is near the beginning', () => {
    expect(createTablePageTokens(0, 12)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 12]);
  });

  it('adds leading and trailing ellipses around a middle page window', () => {
    expect(createTablePageTokens(5, 12)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 12]);
  });

  it('adds a leading ellipsis when the current page is near the end', () => {
    expect(createTablePageTokens(11, 12)).toEqual([1, 'ellipsis', 8, 9, 10, 11, 12]);
  });

  it('returns no page tokens when the total is empty or invalid', () => {
    expect(createTablePageTokens(0, 0)).toEqual([]);
    expect(createTablePageTokens(0, Number.NaN)).toEqual([]);
  });

  it('clamps an out-of-range current page to the valid page range', () => {
    expect(createTablePageTokens(100, 10)).toEqual([1, 'ellipsis', 6, 7, 8, 9, 10]);
    expect(createTablePageTokens(-10, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10]);
  });

  it('deduplicates valid page sizes and always includes the active size', () => {
    expect(resolveTablePageSizeOptions([10, 20, 20, 0, -1, 50.5], 8)).toEqual([8, 10, 20]);
  });
});
