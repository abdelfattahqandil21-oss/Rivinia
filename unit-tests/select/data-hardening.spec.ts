import { describe, expect, it } from 'vitest';
import { createRiviniaSelectData } from '../../projects/select/src/data/remote-options';
import type { SelectPage } from '../../projects/select/src/data/remote-options';
import { prepareLocalSearch } from '../../projects/select/src/lib/local-search';

function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error('Promise not initialized');
  };
  let reject: (reason: unknown) => void = () => {
    throw new Error('Promise not initialized');
  };
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}
const row = (key: string) => ({ key, value: key, label: key });

describe('Remote data hardening', () => {
  it('DATA-H01: ignores 199 out-of-order successes and failures after the latest result', async () => {
    const pending = Array.from({ length: 200 }, () => deferred<SelectPage<string>>());
    const data = createRiviniaSelectData<string>(({ query }) => {
      const entry = pending[Number(query)];
      if (entry === undefined) throw new Error('Unexpected query');
      return entry.promise;
    });
    const requests = pending.map((_, index) => data.search(String(index)));
    const latest = pending[199];
    const latestRequest = requests[199];
    if (latest === undefined || latestRequest === undefined)
      throw new Error('Missing latest request');
    latest.resolve({ options: [row('latest')], nextCursor: null, total: 1 });
    expect(await latestRequest).toBe(true);
    const accepted = data.state();
    for (let index = 198; index >= 0; index--) {
      const entry = pending[index];
      if (entry === undefined) throw new Error('Missing request');
      if (index % 2 === 0) entry.resolve({ options: [row(String(index))], nextCursor: null });
      else entry.reject(new Error('Stale transport error'));
    }
    expect((await Promise.all(requests)).filter(Boolean)).toHaveLength(1);
    expect(data.state()).toBe(accepted);
    data.dispose();
  });

  it('DATA-H02: supersedes an append with a new search and ignores its late result', async () => {
    const append = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ query, cursor }) => {
      if (cursor !== null) return append.promise;
      return Promise.resolve({
        options: [row(query)],
        nextCursor: query === 'old' ? 'page2' : null,
      });
    });
    expect(await data.search('old')).toBe(true);
    const more = data.more();
    expect(await data.search('new')).toBe(true);
    const accepted = data.state();
    append.resolve({ options: [row('stale')], nextCursor: 'page3', total: 100 });
    expect(await more).toBe(false);
    expect(data.state()).toBe(accepted);
    expect(data.state().options).toEqual([row('new')]);
    data.dispose();
  });

  it('DATA-H03: appends 100 ordered pages and stops demand at exhaustion', async () => {
    let calls = 0;
    const data = createRiviniaSelectData<string>(({ cursor }) => {
      calls++;
      const page = cursor === null ? 0 : Number(cursor);
      return Promise.resolve({
        options: Array.from({ length: 10 }, (_, i) => row(String(page * 10 + i))),
        nextCursor: page === 99 ? null : String(page + 1),
        total: 1000,
      });
    });
    expect(await data.search('')).toBe(true);
    for (let page = 1; page < 100; page++) expect(await data.more()).toBe(true);
    expect(data.state().options.map(({ key }) => key)).toEqual(
      Array.from({ length: 1000 }, (_, index) => String(index)),
    );
    expect(data.state().total).toBe(1000);
    expect(await data.more()).toBe(false);
    expect(calls).toBe(100);
    data.dispose();
  });

  it('DATA-H04: rejects malformed later identities atomically and permits retry', async () => {
    let attempts = 0;
    const data = createRiviniaSelectData<string>(({ cursor }) => {
      if (cursor === null) return Promise.resolve({ options: [row('a')], nextCursor: 'next' });
      attempts++;
      return Promise.resolve({
        options: attempts === 1 ? [row('b'), { ...row('invalid'), key: NaN }] : [row('b')],
        nextCursor: null,
      });
    });
    expect(await data.search('')).toBe(true);
    expect(await data.more()).toBe(false);
    expect(data.state().options).toEqual([row('a')]);
    expect(data.state().nextCursor).toBe('next');
    expect(await data.more()).toBe(true);
    expect(data.state().options).toEqual([row('a'), row('b')]);
    data.dispose();
  });

  it('DATA-H05: isolates concurrent consumer-owned data sources', async () => {
    const first = deferred<SelectPage<string>>();
    const second = deferred<SelectPage<string>>();
    const a = createRiviniaSelectData<string>(() => first.promise);
    const b = createRiviniaSelectData<string>(() => second.promise);
    const pendingA = a.search('a');
    const pendingB = b.search('b');
    a.dispose();
    second.resolve({ options: [row('b')], nextCursor: null });
    first.resolve({ options: [row('a')], nextCursor: null });
    expect(await pendingA).toBe(false);
    expect(await pendingB).toBe(true);
    expect(b.state().options).toEqual([row('b')]);
    b.dispose();
  });
});

describe('Local search hardening', () => {
  it('SEARCH-H01: matches 100,000 prepared labels, retaining order, identity and original text', () => {
    const rows = Array.from({ length: 100000 }, (_, key) => ({
      key,
      label: key % 100 === 0 ? `أَسْكَنْدَرِيَّةـ ${String(key)}` : `Café ${String(key)}`,
    }));
    const search = prepareLocalSearch(rows);
    const result = search(' اسكندرية ');
    expect(result).toEqual(rows.filter(({ key }) => key % 100 === 0));
    expect(result[0]).toBe(rows[0]);
    expect(search('CAFE')).toHaveLength(99000);
    expect(search('  ')).toBe(rows);
    expect(search('absent')).toEqual([]);
  }, 20000);
});
