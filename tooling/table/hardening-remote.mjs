import '@angular/compiler';
import { signal } from '@angular/core';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

if (!global.gc) throw new Error('Run with node --expose-gc.');
for (const label of process.argv.slice(2)) {
  const packageRoot = resolve(
    'dist/table-hardening',
    label,
    'node_modules/@rivinia/table/fesm2022',
  );
  const { createTable } = await import(
    pathToFileURL(resolve(packageRoot, 'rivinia-table-headless.mjs'))
  );
  const contexts = [];
  const table = createTable(
    { rows: signal([]), columns: signal([]), rowKey: signal('id') },
    { load: signal((context) => contexts.push(context)), cache: signal(false) },
  );
  function replacePage() {
    const original = { id: 1, marker: 'first remote row' };
    table.refresh();
    contexts[0].commit({ kind: 'page', rows: [original] });
    table.refresh();
    contexts[1].commit({ kind: 'page', rows: [{ id: 2 }] });
    return new WeakRef(original);
  }
  const retired = replacePage();
  for (let i = 0; i < 4; i++) {
    await new Promise((done) => setImmediate(done));
    global.gc();
  }
  console.log(
    JSON.stringify({
      label,
      staleContextsHeld: contexts.length,
      retiredRowReachable: retired.deref() !== undefined,
      currentRow: table.view().rows[0]?.id,
      staleCommitAccepted: contexts[1].commit({ kind: 'page', rows: [] }),
    }),
  );
  table.dispose();
}
