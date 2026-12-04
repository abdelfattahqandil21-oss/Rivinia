import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createWriteStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const [mode, ...labels] = process.argv.slice(2);
if (
  !['bench', 'profile', 'memory', 'retention'].includes(mode) ||
  !labels.length ||
  labels.some((label) => !/^[a-z0-9-]+$/.test(label))
) {
  throw new Error(
    'Usage: hardening-probe.mjs bench|profile|memory|retention <built artifact labels>',
  );
}

async function serve(label) {
  const work = resolve('dist/table-hardening', label);
  const browserFiles = resolve(work, 'out/browser');
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      const route = decodeURIComponent(url.pathname).replace(/^\/|\/$/g, '');
      const file =
        url.searchParams.has('client') && ['plain', 'rivinia'].includes(route)
          ? resolve(work, route + '-client.html')
          : resolve(browserFiles, extname(route) ? route : route + '/index.html');
      if (!file.startsWith(work + sep)) throw new Error('Invalid path');
      const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
      response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
      response.end(await readFile(file));
    } catch {
      response.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, url: 'http://127.0.0.1:' + server.address().port };
}

async function open(browser, url, variant, hydrate) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto(url + '/' + variant + (hydrate ? '' : '?client=1'));
  assert.equal(response.status(), 200);
  const markup = await response.text();
  assert.equal(markup.includes('<table'), hydrate);
  if (!hydrate) assert.doesNotMatch(markup, /_ejsas|ng-state|ngh=/);
  await page.waitForFunction(() => document.documentElement.dataset.stable === 'true');
  await page.locator('hardening-table table').waitFor();
  assert.equal(await page.locator('hardening-table table tbody tr').count(), 8);
  assert.equal(await page.locator('rv-table').count(), variant === 'plain' ? 0 : 1);
  return { page, errors };
}

function summary(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const quantile = (p) => sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)];
  const median = quantile(0.5);
  const deviations = sorted.map((value) => Math.abs(value - median)).sort((a, b) => a - b);
  return {
    n: sorted.length,
    median,
    p95: quantile(0.95),
    mad: deviations[Math.floor(sorted.length / 2)],
    min: sorted[0],
    max: sorted.at(-1),
  };
}

async function render(page, size) {
  return page.evaluate(async (size) => {
    const body = document.querySelector('hardening-table tbody');
    const control = { 0: '#clear', 100: '#hundred', 1000: '#thousand', 10000: '#ten-thousand' };
    const button = document.querySelector(control[size]);
    performance.clearMeasures('fixture-data');
    const start = performance.now();
    const changed = new Promise((done) => {
      const observer = new MutationObserver(() => {
        const visible =
          body.rows.length === 1 && body.rows[0].cells.length === 1 ? 0 : body.rows.length;
        if (visible !== size) return;
        observer.disconnect();
        done();
      });
      observer.observe(body, { childList: true, subtree: true });
    });
    button.click();
    await changed;
    const dom = performance.now();
    body.getBoundingClientRect();
    const end = performance.now();
    const data = performance.getEntriesByName('fixture-data').at(-1)?.duration ?? 0;
    return { total: end - start, data, renderToDom: dom - start - data, layoutBarrier: end - dom };
  }, size);
}

async function profile(page, label) {
  const cdp = await page.context().newCDPSession(page);
  const sizes = process.env.TABLE_PROFILE_SIZES?.split(',').map(Number) ?? [1000];
  for (const size of sizes) {
    const events = [];
    const collect = ({ value }) => events.push(...value);
    cdp.on('Tracing.dataCollected', collect);
    const finished = new Promise((done) => cdp.once('Tracing.tracingComplete', done));
    await cdp.send('Tracing.start', {
      categories: 'devtools.timeline,v8,blink.user_timing,disabled-by-default-v8.gc',
    });
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.start');
    await render(page, 0);
    await render(page, size);
    const { profile: cpuProfile } = await cdp.send('Profiler.stop');
    await writeFile(`dist/table-hardening/${label}-${size}.cpuprofile`, JSON.stringify(cpuProfile));
    await cdp.send('Tracing.end');
    await finished;
    cdp.off('Tracing.dataCollected', collect);
    await writeFile(
      `dist/table-hardening/${label}-${size}-trace.json`,
      JSON.stringify({ traceEvents: events }),
    );
    const timings = {};
    for (const event of events) {
      if (
        event.ph === 'X' &&
        /^(UpdateLayoutTree|Layout|MinorGC|MajorGC|FunctionCall|EventDispatch|Paint)$/.test(
          event.name,
        )
      ) {
        timings[event.name] = (timings[event.name] ?? 0) + event.dur / 1000;
      }
    }
    console.log(JSON.stringify({ label, size, traceMs: timings }));
  }
  await cdp.detach();
}

async function bench(browser, targets) {
  const cases = await Promise.all(
    targets.map(async ({ label, url }) => ({
      label,
      ...(await open(browser, url, 'rivinia', true)),
    })),
  );
  const sizes = process.env.TABLE_BENCH_SIZES?.split(',').map(Number) ?? [100, 1000, 10000];
  if (sizes.some((size) => ![100, 1000, 10000].includes(size)))
    throw new Error('Unsupported benchmark size.');
  for (const size of sizes) {
    const n = size === 10000 ? 6 : 24;
    const results = cases.map(() => []);
    for (let iteration = -4; iteration < n; iteration++) {
      for (let offset = 0; offset < cases.length; offset++) {
        const index = (((iteration + 4) % cases.length) + offset) % cases.length;
        const { page } = cases[index];
        await page.bringToFront();
        await render(page, 0);
        const sample = await render(page, size);
        if (iteration >= 0) results[index].push(sample);
      }
    }
    for (const [index, { label }] of cases.entries()) {
      const samples = results[index];
      console.log(
        JSON.stringify({
          label,
          size,
          ...Object.fromEntries(
            Object.keys(samples[0]).map((key) => [
              key,
              summary(samples.map((sample) => sample[key])),
            ]),
          ),
        }),
      );
    }
  }
  for (const { label, page, errors } of cases) {
    await profile(page, label);
    assert.deepEqual(errors, []);
    await page.close();
  }
}

async function retentionCase(browser, { label, url }, variant, hydrate) {
  const { page, errors } = await open(browser, url, variant, hydrate);
  const cdp = await page.context().newCDPSession(page);
  const path = `dist/table-hardening/${label}-${variant}-${hydrate ? 'hydrated' : 'client'}.heapsnapshot`;
  async function evaluate(expression) {
    const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      objectGroup: 'table-retention',
    });
    assert.equal(exceptionDetails, undefined, JSON.stringify(exceptionDetails));
    return result.value;
  }
  async function collect() {
    await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'table-retention' });
    await cdp.send('Runtime.discardConsoleEntries');
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  }

  try {
    const before = await collect();
    const counts = await evaluate(
      `(${async () => {
        const table = () => document.querySelector('hardening-table table');
        const toggle = document.getElementById('toggle');
        let created = 0;
        let destroyed = 0;
        for (let ordinal = 0; ordinal < 100; ordinal++) {
          const node = table();
          if (!node) throw new Error('Missing table');
          Object.defineProperty(node, 'rvHardeningOrdinal', { value: 'retired-' + ordinal });
          toggle.click();
          await new Promise((done) => requestAnimationFrame(done));
          if (table() || node.isConnected) throw new Error('Table remained mounted');
          destroyed++;
          toggle.click();
          await new Promise((done) => requestAnimationFrame(done));
          if (!table() || table() === node) throw new Error('Table was not recreated');
          created++;
        }
        return { created, destroyed, hooks: Number(document.documentElement.dataset.destroyed) };
      }})()`,
    );
    assert.deepEqual(counts, { created: 100, destroyed: 100, hooks: 100 });
    const after = await collect();
    const output = createWriteStream(path);
    const record = ({ chunk }) => output.write(chunk);
    cdp.on('HeapProfiler.addHeapSnapshotChunk', record);
    await cdp.send('HeapProfiler.takeHeapSnapshot');
    cdp.off('HeapProfiler.addHeapSnapshotChunk', record);
    output.end();
    await once(output, 'finish');
    console.log(
      JSON.stringify({
        label,
        variant,
        hydrate,
        ...counts,
        before,
        after,
        delta: after - before,
        path,
      }),
    );
    assert.deepEqual(errors, []);
  } finally {
    await cdp.detach();
    await page.context().close();
  }
}

async function memoryCase(browser, { label, url }, variant, hydrate) {
  const { page, errors } = await open(browser, url, variant, hydrate);
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    window.retired = [];
  });
  async function checkpoint(phase, cycles) {
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const dom = await cdp.send('Memory.getDOMCounters');
    const observed = await page.evaluate(() => ({
      destroyed: Number(document.documentElement.dataset.destroyed ?? 0),
      retained: window.retired.flatMap((ref, ordinal) => {
        const node = ref.deref();
        return node
          ? [
              {
                ordinal,
                connected: node.isConnected,
                subtreeElements: node.querySelectorAll('*').length + 1,
              },
            ]
          : [];
      }),
    }));
    console.log(
      JSON.stringify({
        label,
        variant,
        hydrate,
        phase,
        cycles,
        heap: heap.usedSize,
        ...dom,
        ...observed,
      }),
    );
    if (
      process.env.TABLE_CAPTURE_HEAP === '1' &&
      observed.retained.length &&
      (cycles === 1000 || cycles === 2000 || phase === 'app')
    ) {
      const path =
        [
          'dist/table-hardening/retaining',
          label,
          variant,
          hydrate ? 'hydrated' : 'client',
          phase,
        ].join('-') + '.heapsnapshot';
      const output = createWriteStream(path);
      const record = ({ chunk }) => output.write(chunk);
      cdp.on('HeapProfiler.addHeapSnapshotChunk', record);
      await cdp.send('HeapProfiler.takeHeapSnapshot');
      cdp.off('HeapProfiler.addHeapSnapshotChunk', record);
      output.end();
      await once(output, 'finish');
    }
    if (phase !== 'initial') assert.equal(observed.destroyed, cycles);
    assert.ok(observed.retained.every(({ connected }) => !connected));
  }
  await checkpoint('initial', 0);
  for (const phase of ['conditional', 'routed']) {
    for (const cycles of [100, 400, 500]) {
      await page.evaluate(
        async ({ phase, cycles, variant }) => {
          const table = () => document.querySelector('hardening-table table');
          async function click(id, expected) {
            const next = new Promise((done) => {
              const observer = new MutationObserver(() => {
                if (Boolean(table()) !== expected) return;
                observer.disconnect();
                done();
              });
              observer.observe(document.body, { childList: true, subtree: true });
            });
            await new Promise((done) => setTimeout(done, 0));
            document.getElementById(id).click();
            await next;
          }
          for (let cycle = 0; cycle < cycles; cycle++) {
            const node = table();
            const ordinal = window.retired.length;
            if (ordinal === 0 || ordinal === 1000) {
              Object.defineProperty(node, 'rvHardeningOrdinal', { value: ordinal });
            }
            window.retired.push(new WeakRef(node));
            await click(phase === 'conditional' ? 'toggle' : 'away-link', false);
            await click(phase === 'conditional' ? 'toggle' : variant, true);
          }
        },
        { phase, cycles, variant },
      );
      await checkpoint(phase, await page.evaluate(() => window.retired.length));
    }
  }
  await page.evaluate(() => {
    const node = document.querySelector('hardening-table table');
    Object.defineProperty(node, 'rvHardeningOrdinal', { value: window.retired.length });
    window.retired.push(new WeakRef(node));
    document.getElementById('destroy').click();
  });
  assert.equal(await page.locator('hardening-table table').count(), 0);
  await checkpoint('app', 2001);
  assert.deepEqual(errors, []);
  await page.close();
}

const targets = await Promise.all(
  labels.map(async (label) => ({ label, ...(await serve(label)) })),
);
const browser = await chromium.launch();
try {
  console.log(JSON.stringify({ mode, chromium: browser.version() }));
  if (mode === 'bench') await bench(browser, targets);
  else if (mode === 'profile') {
    for (const target of targets) {
      const { page, errors } = await open(browser, target.url, 'rivinia', true);
      await profile(page, target.label);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } else if (mode === 'retention') {
    for (const target of targets) {
      for (const hydrate of [true, false]) {
        for (const variant of ['plain', 'rivinia']) {
          await retentionCase(browser, target, variant, hydrate);
        }
      }
    }
  } else {
    for (const target of targets) {
      await Promise.all(
        ['plain', 'rivinia'].flatMap((variant) =>
          [true, false].map((hydrate) => memoryCase(browser, target, variant, hydrate)),
        ),
      );
    }
  }
} finally {
  await browser.close();
  for (const { server } of targets) server.close();
}
