import { expect, test } from '@playwright/test';

test('virtualized 10,000-row scroll keeps the rendered window bounded', async ({ page }) => {
  await page.goto('/');
  const region = page.getByRole('region', { name: 'Virtual records scroll area' });
  const table = region.getByRole('table', { name: 'Virtual records' });
  await expect(table).toHaveAttribute('aria-rowcount', '10001');
  await expect(table.locator('tbody tr[aria-rowindex]')).toHaveCount(10);
  const viewport = await region.evaluate((node) => ({
    height: node.clientHeight,
    totalHeight: 10_000 * 32,
  }));
  const samples: number[] = [];
  let maximumRows = 0;
  for (let sample = 0; sample < 30; sample++) {
    const result = await region.evaluate(
      async (node, offset) => {
        const start = performance.now();
        node.scrollTop = offset;
        node.dispatchEvent(new Event('scroll'));
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              resolve();
            }),
          ),
        );
        return {
          elapsedMs: performance.now() - start,
          rows: node.querySelectorAll('tbody tr[aria-rowindex]').length,
        };
      },
      sample % 2 ? 0 : viewport.totalHeight - viewport.height,
    );
    samples.push(result.elapsedMs);
    maximumRows = Math.max(maximumRows, result.rows);
  }
  samples.sort((a, b) => a - b);
  await region.focus();
  await region.press('End');
  await expect(table.getByRole('rowheader', { name: 'Virtual 9999', exact: true })).toBeVisible();
  await expect(region).toBeFocused();
  expect(maximumRows).toBeLessThan(20);
  process.stdout.write(
    JSON.stringify({
      kind: 'table-virtual-scroll',
      sourceRows: 10_000,
      renderedRows: maximumRows,
      samples: samples.length,
      medianMs: samples[Math.floor(samples.length / 2)],
      p95Ms: samples[Math.ceil(samples.length * 0.95) - 1],
    }) + '\n',
  );
});

test('records a local render and retained-heap baseline', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const table = page.getByRole('table', { name: 'Records', exact: true });
  const clear = page.getByRole('button', { name: 'Clear' });
  const cdp = await context.newCDPSession(page);
  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    return usedSize;
  }

  await clear.click();
  await expect(table.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();
  const baseline = await heap();

  for (const size of [100, 1000, 10_000]) {
    const render = page.getByRole('button', { name: `Render ${String(size)}`, exact: true });
    const samples: number[] = [];
    let observedLongTasks = 0;
    let bodyElements = 0;
    for (let run = 0; run < (size === 10_000 ? 4 : 16); run++) {
      await clear.click();
      await expect(table.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();
      const measurement = await render.evaluate(async (button, expectedRows) => {
        if (!(button instanceof HTMLButtonElement)) throw new Error('Missing render button');
        const body = document.querySelector<HTMLTableSectionElement>('rv-table table tbody');
        if (!body) throw new Error('Missing table body');
        let longTasks = 0;
        const longTaskObserver = new PerformanceObserver((entries) => {
          longTasks += entries.getEntries().length;
        });
        longTaskObserver.observe({ type: 'longtask' });
        const start = performance.now();
        await new Promise<void>((resolve) => {
          const observer = new MutationObserver(() => {
            if (body.rows.length !== expectedRows) return;
            observer.disconnect();
            resolve();
          });
          observer.observe(body, { childList: true });
          button.click();
        });
        body.getBoundingClientRect();
        const elapsed = performance.now() - start;
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            setTimeout(resolve, 0);
          });
        });
        longTasks += longTaskObserver.takeRecords().length;
        longTaskObserver.disconnect();
        return {
          elapsed,
          rows: body.rows.length,
          cells: body.querySelectorAll('th, td').length,
          elements: body.querySelectorAll('*').length,
          longTasks,
        };
      }, size);
      expect(measurement.rows).toBe(size);
      expect(measurement.cells).toBe(size * 6);
      samples.push(measurement.elapsed);
      observedLongTasks += measurement.longTasks;
      bodyElements = measurement.elements;
    }

    const [first, ...warm] = samples;
    warm.sort((a, b) => a - b);
    const live = await heap();
    await clear.click();
    await expect(table.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();
    const cleared = await heap();
    const result = {
      rows: size,
      cells: size * 6,
      bodyElements,
      observedLongTasks,
      firstMs: first,
      warmSamples: warm.length,
      medianMs: warm[Math.floor(warm.length / 2)],
      p95Ms: warm[Math.ceil(warm.length * 0.95) - 1],
      liveHeapDeltaBytes: live - baseline,
      clearedHeapDeltaBytes: cleared - baseline,
    };
    process.stdout.write(JSON.stringify(result) + '\n');
  }

  await page.getByRole('button', { name: 'Toggle', exact: true }).click();
  await expect(table).toHaveCount(0);
  process.stdout.write(
    JSON.stringify({ destroyedHeapDeltaBytes: (await heap()) - baseline }) + '\n',
  );
  await cdp.detach();
});

for (const [name, path, hydrate] of [
  ['client-rendered Rivinia destruction', '/index.csr.html?client=1', false],
  ['Angular hydration retention', '/', true],
] as const) {
  test(name + ' after 100 create/destroy cycles', async ({ page, context }) => {
    test.setTimeout(120_000);
    test.skip(
      hydrate,
      'Parked by project decision: known upstream Angular hydration-retention behavior; keep this regression probe for re-evaluation after the Angular fix.',
    );
    const response = await page.goto(path);
    if (!response) throw new Error('Missing fixture response');
    expect((await response.text()).includes('ngh=')).toBe(hydrate);
    const records = page.getByRole('table', { name: 'Records', exact: true });
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(records.getByRole('cell', { name: 'No rows', exact: true })).toBeVisible();
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const before = await cdp.send('Runtime.getHeapUsage');
    const toggle = page.getByRole('button', { name: 'Toggle', exact: true });
    let created = 0;
    let destroyed = 0;
    await page.evaluate(() =>
      Reflect.set(window, 'retiredTableNodes', new Map<number, WeakRef<Element>>()),
    );
    for (let cycle = 0; cycle < 100; cycle++) {
      await records.evaluate((node, cycleIndex) => {
        const retired: unknown = Reflect.get(window, 'retiredTableNodes');
        if (!(retired instanceof Map)) throw new Error('Missing retired table counter');
        retired.set(cycleIndex, new WeakRef(node));
      }, cycle);
      await toggle.click();
      await expect(records).toHaveCount(0);
      destroyed++;
      await toggle.click();
      await expect(records).toHaveCount(1);
      created++;
    }
    const counts = { created, destroyed };
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              done();
            });
          });
        }),
    );
    await cdp.send('Runtime.discardConsoleEntries');
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const after = await cdp.send('Runtime.getHeapUsage');
    const retainedNodes = await page.evaluate(() => {
      const retired: unknown = Reflect.get(window, 'retiredTableNodes');
      if (!(retired instanceof Map)) throw new Error('Missing retired table counter');
      const retained: number[] = [];
      for (const [ordinal, item] of retired) {
        if (typeof ordinal === 'number' && item instanceof WeakRef && item.deref() !== undefined) {
          retained.push(ordinal);
        }
      }
      return retained;
    });
    expect(counts).toEqual({ created: 100, destroyed: 100 });
    process.stdout.write(
      JSON.stringify({
        ...counts,
        retainedNodes,
        heapDeltaBytes: after.usedSize - before.usedSize,
      }) + '\n',
    );
    await cdp.detach();
    expect(retainedNodes).toEqual([]);
  });
}
