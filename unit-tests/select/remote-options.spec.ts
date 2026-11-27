import { describe, expect, it } from 'vitest';
import { createRiviniaSelectData } from '../../projects/select/src/data/remote-options';
import type { SelectPage } from '../../projects/select/src/data/remote-options';

const alpha = { key: 'a', value: 'a', label: 'Alpha' };
const beta = { key: 'b', value: 'b', label: 'Beta' };

function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error('Missing resolver');
  };
  let reject: (reason?: unknown) => void = () => {
    throw new Error('Missing rejecter');
  };

  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });

  return { promise, resolve, reject };
}

describe('Rivinia Select remote data', () => {
  it('allows only the latest query to publish a successful result', async () => {
    const oldPage = deferred<SelectPage<string>>();
    const newPage = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ query }) =>
      query === 'old' ? oldPage.promise : newPage.promise,
    );

    const oldRequest = data.search('old');
    const newRequest = data.search('new');

    newPage.resolve({ options: [beta], nextCursor: null, total: 1 });
    expect(await newRequest).toBe(true);

    oldPage.resolve({ options: [alpha], nextCursor: null, total: 1 });
    expect(await oldRequest).toBe(false);
    expect(data.state().options).toEqual([beta]);
    expect(data.state().query).toBe('new');
    data.dispose();
  });

  it('does not let a stale rejection replace a newer successful result', async () => {
    const oldPage = deferred<SelectPage<string>>();
    const newPage = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ query }) =>
      query === 'old' ? oldPage.promise : newPage.promise,
    );

    const oldRequest = data.search('old');
    const newRequest = data.search('new');

    newPage.resolve({ options: [beta], nextCursor: null });
    expect(await newRequest).toBe(true);

    oldPage.reject(new Error('stale failure'));
    expect(await oldRequest).toBe(false);
    expect(data.state().status).toBe('ready');
    expect(data.state().options).toEqual([beta]);
    expect(data.state().error).toBeUndefined();
    data.dispose();
  });

  it('preserves total while loading more and when the next page omits total', async () => {
    const nextPage = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ cursor }) =>
      cursor === null
        ? Promise.resolve({ options: [alpha], nextCursor: 'p2', total: 20 })
        : nextPage.promise,
    );

    expect(await data.search('')).toBe(true);
    const more = data.more();

    expect(data.state()).toMatchObject({
      status: 'more',
      options: [alpha],
      nextCursor: 'p2',
      total: 20,
    });

    nextPage.resolve({ options: [beta], nextCursor: null });
    expect(await more).toBe(true);
    expect(data.state()).toMatchObject({
      status: 'ready',
      options: [alpha, beta],
      nextCursor: null,
      total: 20,
    });
    data.dispose();
  });

  it('preserves accepted options, cursor and total after a load-more failure', async () => {
    const nextPage = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ cursor }) =>
      cursor === null
        ? Promise.resolve({ options: [alpha], nextCursor: 'p2', total: 20 })
        : nextPage.promise,
    );

    await data.search('');
    const more = data.more();
    nextPage.reject(new Error('network unavailable'));

    expect(await more).toBe(false);
    expect(data.state()).toMatchObject({
      status: 'error',
      options: [alpha],
      nextCursor: 'p2',
      total: 20,
    });
    expect(data.state().error).toBeInstanceOf(Error);
    data.dispose();
  });

  it('allows retrying the same cursor after a failed page', async () => {
    let attempts = 0;
    const data = createRiviniaSelectData<string>(({ cursor }) => {
      if (cursor === null) return Promise.resolve({ options: [alpha], nextCursor: 'p2', total: 2 });

      attempts += 1;
      return attempts === 1
        ? Promise.reject(new Error('temporary failure'))
        : Promise.resolve({ options: [beta], nextCursor: null, total: 2 });
    });

    await data.search('');
    expect(await data.more()).toBe(false);
    expect(data.state().nextCursor).toBe('p2');
    expect(await data.more()).toBe(true);
    expect(data.state().options).toEqual([alpha, beta]);
    expect(data.state().total).toBe(2);
    data.dispose();
  });

  it('updates total when the server supplies a newer total on a later page', async () => {
    const data = createRiviniaSelectData<string>(({ cursor }) =>
      cursor === null
        ? Promise.resolve({ options: [alpha], nextCursor: 'p2', total: 10 })
        : Promise.resolve({ options: [beta], nextCursor: null, total: 12 }),
    );

    await data.search('');
    expect(await data.more()).toBe(true);
    expect(data.state().total).toBe(12);
    data.dispose();
  });

  it('does not carry the previous query total into a fresh search', async () => {
    const nextSearch = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ query }) =>
      query === 'first'
        ? Promise.resolve({ options: [alpha], nextCursor: null, total: 10 })
        : nextSearch.promise,
    );

    await data.search('first');
    const second = data.search('second');

    expect(data.state().status).toBe('searching');
    expect(data.state().total).toBeUndefined();

    nextSearch.resolve({ options: [beta], nextCursor: null });
    expect(await second).toBe(true);
    expect(data.state().total).toBeUndefined();
    data.dispose();
  });

  it('deduplicates concurrent load-more requests', async () => {
    const nextPage = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ cursor }) =>
      cursor === null ? Promise.resolve({ options: [alpha], nextCursor: 'p2' }) : nextPage.promise,
    );

    await data.search('');
    const first = data.more();
    expect(await data.more()).toBe(false);

    nextPage.resolve({ options: [beta], nextCursor: null });
    expect(await first).toBe(true);
    expect(data.state().options).toEqual([alpha, beta]);
    data.dispose();
  });

  it('rejects duplicate identities across pages without partially merging', async () => {
    let attempts = 0;
    const data = createRiviniaSelectData<string>(({ cursor }) => {
      if (cursor === null) return Promise.resolve({ options: [alpha], nextCursor: 'p2' });

      attempts += 1;
      return attempts === 1
        ? Promise.resolve({ options: [alpha], nextCursor: 'p3' })
        : Promise.resolve({ options: [beta], nextCursor: null });
    });

    await data.search('');
    expect(await data.more()).toBe(false);
    expect(data.state()).toMatchObject({
      status: 'error',
      options: [alpha],
      nextCursor: 'p2',
    });

    expect(await data.more()).toBe(true);
    expect(data.state().options).toEqual([alpha, beta]);
    data.dispose();
  });

  it('rejects a cursor that does not advance', async () => {
    const data = createRiviniaSelectData<string>(({ cursor }) =>
      cursor === null
        ? Promise.resolve({ options: [alpha], nextCursor: 'p2' })
        : Promise.resolve({ options: [beta], nextCursor: 'p2' }),
    );

    await data.search('');
    expect(await data.more()).toBe(false);
    expect(data.state()).toMatchObject({
      status: 'error',
      options: [alpha],
      nextCursor: 'p2',
    });
    data.dispose();
  });

  it('rejects an invalid server total atomically', async () => {
    const data = createRiviniaSelectData<string>(() =>
      Promise.resolve({ options: [alpha], nextCursor: null, total: 0 }),
    );

    expect(await data.search('')).toBe(false);
    expect(data.state().status).toBe('error');
    expect(data.state().options).toEqual([]);
    data.dispose();
  });

  it('invalidates an in-flight result when cancelled and remains reusable', async () => {
    const pending = deferred<SelectPage<string>>();
    const next = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(({ query }) =>
      query === 'first' ? pending.promise : next.promise,
    );

    const first = data.search('first');
    data.cancel();

    expect(data.state()).toEqual({
      query: '',
      options: [],
      nextCursor: null,
      status: 'idle',
    });

    pending.resolve({ options: [alpha], nextCursor: null });
    expect(await first).toBe(false);

    const second = data.search('second');
    next.resolve({ options: [beta], nextCursor: null });
    expect(await second).toBe(true);
    expect(data.state().options).toEqual([beta]);
    data.dispose();
  });

  it('invalidates an in-flight rejection when cancelled', async () => {
    const pending = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(() => pending.promise);

    const request = data.search('first');
    data.cancel();
    pending.reject(new Error('late failure'));

    expect(await request).toBe(false);
    expect(data.state().status).toBe('idle');
    data.dispose();
  });

  it('invalidates pending work on disposal and rejects later requests', async () => {
    const pending = deferred<SelectPage<string>>();
    const data = createRiviniaSelectData<string>(() => pending.promise);

    const request = data.search('first');
    data.dispose();
    pending.resolve({ options: [alpha], nextCursor: null });

    expect(await request).toBe(false);
    expect(await data.search('after-dispose')).toBe(false);
    expect(await data.more()).toBe(false);
    expect(data.state().status).toBe('idle');
    data.dispose();
  });

  it('survives reentrant search started by a previous request abort listener', async () => {
    const firstPage = deferred<SelectPage<string>>();
    const reentrantPage = deferred<SelectPage<string>>();
    let reentrantRequest: Promise<boolean> | undefined;

    const data = createRiviniaSelectData<string>(({ query, signal }) => {
      if (query === 'first') {
        signal.addEventListener(
          'abort',
          () => {
            reentrantRequest = data.search('reentrant');
          },
          { once: true },
        );
        return firstPage.promise;
      }

      if (query === 'reentrant') return reentrantPage.promise;
      return Promise.resolve({ options: [beta], nextCursor: null });
    });

    const first = data.search('first');
    const superseded = data.search('outer');

    expect(await superseded).toBe(false);
    expect(reentrantRequest).toBeDefined();

    reentrantPage.resolve({ options: [beta], nextCursor: null });
    expect(await reentrantRequest).toBe(true);

    firstPage.resolve({ options: [alpha], nextCursor: null });
    expect(await first).toBe(false);
    expect(data.state().options).toEqual([beta]);
    data.dispose();
  });
});
