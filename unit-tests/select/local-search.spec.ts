import { describe, expect, it } from 'vitest';
import { prepareLocalSearch } from '../../projects/select/src/lib/local-search';

describe('Select local search', () => {
  it('compares Latin accents and Arabic marks while preserving records and order', () => {
    const options = [
      { key: 0, label: 'Café' },
      { key: 'a', label: 'أَسْـكَنْدَرِيَّة' },
      { key: 'other', label: 'CAFÉ Nord' },
    ];
    const search = prepareLocalSearch(options);
    expect(search(' CAFE ')).toEqual([options[0], options[2]]);
    expect(search('اسكندرية')[0]).toBe(options[1]);
    expect(search('   ')).toBe(options);
    expect(search('missing')).toEqual([]);
  });
});
