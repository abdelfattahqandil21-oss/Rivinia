import '@angular/compiler';
import { tableColumn } from '@rivinia/table';
import { aggregateTableRows, exportTableCsv } from '@rivinia/table/headless';
import { describe, expect, it } from 'vitest';

describe('CSV output', () => {
  it('quotes delimiters and line breaks, hides columns, and neutralizes formula strings', () => {
    const column = tableColumn<{
      readonly title: string;
      readonly note: string;
      readonly price: number;
      readonly hidden: boolean;
    }>();
    const fields = [
      column.accessor('title', { header: 'Name' }),
      column.accessor('note', { header: 'Note' }),
      column.accessor('price', { header: 'Price' }),
      column.accessor('hidden', { header: 'Hidden', hidden: true }),
    ];
    expect(
      exportTableCsv(
        [
          { title: 'A, B', note: '"quoted"\nline', price: -5, hidden: false },
          { title: ' =1+1', note: '', price: 0, hidden: true },
        ],
        fields,
      ),
    ).toBe('Name,Note,Price\r\n"A, B","""quoted""\nline",-5\r\n\' =1+1,,0');
  });
});

describe('numeric aggregations', () => {
  it('ignores unavailable operands and summarizes finite values in one pass', () => {
    const result = aggregateTableRows(
      [{ amount: -1 }, { amount: 5 }, { amount: NaN }, { amount: null }],
      ({ amount }) => amount,
    );
    expect(result).toEqual({ count: 2, sum: 4, minimum: -1, maximum: 5, average: 2 });
    expect(aggregateTableRows([null], (value) => value)).toEqual({
      count: 0,
      sum: 0,
      minimum: undefined,
      maximum: undefined,
      average: undefined,
    });
  });
});
