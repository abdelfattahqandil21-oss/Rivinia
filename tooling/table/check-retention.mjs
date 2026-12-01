import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { once } from 'node:events';
const address = 'http://127.0.0.1:4183';
const directory = process.argv[2] ?? 'dist/e2e/table-consumer/hydration/browser';
const snapshot = process.argv[3] ?? 'dist/table-retained-node.heapsnapshot';
const server = spawn(
  'python3',
  ['-m', 'http.server', '4183', '--bind', '127.0.0.1', '--directory', directory],
  { stdio: 'ignore' },
);
const browser = await chromium.launch();
try {
  for (let tries = 0; tries < 20; tries++) {
    try {
      await fetch(address);
      break;
    } catch {
      await new Promise((done) => setTimeout(done, 50));
    }
  }
  const page = await browser.newPage();
  await page.goto(address);
  const table = page.getByRole('table', { name: 'Records', exact: true });
  const clear = page.getByRole('button', { name: 'Clear', exact: true });
  if (await clear.count()) {
    await clear.click();
    await table.getByRole('cell', { name: 'No rows', exact: true }).waitFor();
  } else {
    await page.getByRole('button', { name: 'Toggle', exact: true }).focus();
  }
  await table.evaluate((node) => {
    Object.defineProperty(node, 'rvRetiredHeapMarker', { value: 'rv-detached-hydrated-table' });
    Reflect.set(window, 'rvDetachedProbe', new WeakRef(node));
  });
  await page.getByRole('button', { name: 'Toggle', exact: true }).click();
  await table.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Toggle', exact: true }).click();
  await table.waitFor();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const retained = await page.evaluate(
    () => Reflect.get(window, 'rvDetachedProbe')?.deref() !== undefined,
  );
  console.log({ retainedWithoutPlaywrightTracing: retained });
  if (retained) {
    const file = createWriteStream(snapshot);
    cdp.on('HeapProfiler.addHeapSnapshotChunk', ({ chunk }) => file.write(chunk));
    await cdp.send('HeapProfiler.takeHeapSnapshot');
    file.end();
    await once(file, 'finish');
    console.log(snapshot);
  }
} finally {
  await browser.close();
  server.kill();
}
