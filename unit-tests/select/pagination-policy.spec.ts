import { describe, expect, it } from 'vitest';
import { createRiviniaSelectData } from '../../projects/select/src/data/remote-options';
import type { SelectPage } from '../../projects/select/src/data/remote-options';
const row = (key: string) => ({ key, label: key, value: key });
function pages(responses: SelectPage<string>[]) {
  return createRiviniaSelectData<string>(() => {
    const page = responses.shift();
    if (!page) throw new Error('Unexpected request');
    return Promise.resolve(page);
  });
}
describe('Approved pagination adapter policy', () => {
  it('PAGE-H01: rejects a longer cursor cycle atomically and permits retry', async () => {
    const data = pages([
      { options: [row('1')], nextCursor: 'A', total: 4 },
      { options: [row('2')], nextCursor: 'B' },
      { options: [row('3')], nextCursor: 'A' },
      { options: [row('3')], nextCursor: 'C' },
      { options: [row('4')], nextCursor: null },
    ]);
    try {
      expect(await data.search('')).toBe(true);
      expect(await data.more()).toBe(true);
      expect(await data.more()).toBe(false);
      expect(data.state()).toMatchObject({
        status: 'error',
        options: [row('1'), row('2')],
        nextCursor: 'B',
        total: 4,
      });
      expect(await data.more()).toBe(true);
      expect(await data.more()).toBe(true);
      expect(await data.more()).toBe(false);
      expect(data.state().options).toEqual(['1', '2', '3', '4'].map(row));
    } finally {
      data.dispose();
    }
  });
  it('PAGE-H02: rejects an omitted total conflict and accepts an authoritative replacement', async () => {
    const data = pages([
      { options: [row('1')], nextCursor: 'A', total: 1 },
      { options: [row('2')], nextCursor: null },
      { options: [row('2')], nextCursor: null, total: 2 },
    ]);
    try {
      expect(await data.search('')).toBe(true);
      expect(await data.more()).toBe(false);
      expect(data.state()).toMatchObject({
        status: 'error',
        options: [row('1')],
        nextCursor: 'A',
        total: 1,
      });
      expect(await data.more()).toBe(true);
      expect(data.state()).toMatchObject({
        status: 'ready',
        options: [row('1'), row('2')],
        total: 2,
      });
    } finally {
      data.dispose();
    }
  });
  it('PAGE-H03: resets cursor history on same-query search and cancel', async () => {
    const data = pages(Array.from({ length: 3 }, () => ({ options: [row('1')], nextCursor: 'A' })));
    try {
      expect(await data.search('same')).toBe(true);
      expect(await data.search('same')).toBe(true);
      data.cancel();
      expect(await data.search('same')).toBe(true);
      expect(data.state().total).toBeUndefined();
    } finally {
      data.dispose();
    }
  });
  it('PAGE-H04: a stale response cannot poison a new generation cursor history', async () => {
    let resolveOld: (page: SelectPage<string>) => void = () => {
      throw new Error('Missing resolver');
    };
    const old = new Promise<SelectPage<string>>((resolve) => {
      resolveOld = resolve;
    });
    const data = createRiviniaSelectData<string>(({ query, cursor }) => {
      if (query === 'old') return old;
      return Promise.resolve(
        cursor === null
          ? { options: [row('1')], nextCursor: 'A' }
          : { options: [row('2')], nextCursor: 'B' },
      );
    });
    try {
      const stale = data.search('old');
      expect(await data.search('new')).toBe(true);
      resolveOld({ options: [row('old')], nextCursor: 'B' });
      expect(await stale).toBe(false);
      expect(await data.more()).toBe(true);
      expect(data.state().nextCursor).toBe('B');
    } finally {
      data.dispose();
    }
  });
  it('PAGE-H05: unknown total stays unknown and explicit cursor termination controls exhaustion', async () => {
    const data = pages([
      { options: [row('1')], nextCursor: 'A' },
      { options: [row('2')], nextCursor: null },
    ]);
    try {
      expect(await data.search('')).toBe(true);
      expect(await data.more()).toBe(true);
      expect(data.state().total).toBeUndefined();
      expect(await data.more()).toBe(false);
    } finally {
      data.dispose();
    }
  });
});
