import { describe, expect, it } from 'vitest';
import { createRiviniaSelectData } from '../../projects/select/src/data/remote-options';
import type { SelectPage } from '../../projects/select/src/data/remote-options';
import { RiviniaTreeSelection } from '../../projects/select/src/tree/tree-controller';
const a = { key: 'a', value: 'a', label: 'Alpha' };
const b = { key: 'b', value: 'b', label: 'Beta' };
function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error('Missing resolver');
  };
  const promise = new Promise<T>((accept) => {
    resolve = accept;
  });
  return { promise, resolve };
}
describe('optional select features', () => {
  it('discards stale data even if the loader ignores abort', async () => {
    const first = deferred<SelectPage<string>>();
    const second = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ query }) =>
      query === 'old' ? first.promise : second.promise,
    );
    const old = data.search('old');
    const latest = data.search('new');
    second.resolve({ options: [b], nextCursor: null });
    expect(await latest).toBe(true);
    first.resolve({ options: [a], nextCursor: null });
    expect(await old).toBe(false);
    expect(data.state().options).toEqual([b]);
    data.dispose();
  });
  it('rejects overlapping pages atomically and deduplicates in-flight demand', async () => {
    const next = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ cursor }) =>
      cursor === null ? Promise.resolve({ options: [a], nextCursor: 'p2' }) : next.promise,
    );
    await data.search('');
    const more = data.more();
    expect(await data.more()).toBe(false);
    next.resolve({ options: [a], nextCursor: null });
    expect(await more).toBe(false);
    expect(data.state().options).toEqual([a]);
    data.dispose();
  });
  it('keeps loaded rows and retries the same cursor after a page failure', async () => {
    const failedPage = deferred<SelectPage<string>>();
    let attempts = 0;
    const data = createRiviniaSelectData<string>(({ cursor }) => {
      if (cursor === null) return Promise.resolve({ options: [a], nextCursor: 'p2' });
      expect(cursor).toBe('p2');
      attempts += 1;
      return attempts === 1
        ? failedPage.promise
        : Promise.resolve({ options: [b], nextCursor: null });
    });

    await data.search('');
    const loading = data.more();
    expect(data.state()).toMatchObject({ status: 'more', options: [a] });
    failedPage.resolve({ options: [b], nextCursor: 'p2' });
    expect(await loading).toBe(false);
    expect(data.state()).toMatchObject({ status: 'error', options: [a], nextCursor: 'p2' });
    expect(await data.more()).toBe(true);
    expect(data.state()).toMatchObject({ status: 'ready', options: [a, b], nextCursor: null });
    data.dispose();
  });
  it('expands and collapses tree nodes without changing committed descendants', () => {
    const tree = new RiviniaTreeSelection<string>('multiple');
    tree.replaceNodes([{ ...a, children: [b] }]);
    tree.move('first');
    tree.moveInto();
    tree.moveInto();
    expect(tree.activeKey()).toBe('b');
    expect(tree.select('b')).toBe(true);
    tree.moveOut();
    tree.moveOut();
    expect(tree.visibleRows().map(({ key }) => key)).toEqual(['a']);
    expect(tree.selected().map(({ key }) => key)).toEqual(['b']);
    tree.dispose();
  });
});
