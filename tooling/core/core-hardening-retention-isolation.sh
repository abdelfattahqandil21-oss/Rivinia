#!/usr/bin/env bash
# Rivinia final independent Core audit. No source edits, installs, commits, pushes, or publishing.
set -euo pipefail
root="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo 'Run inside Rivinia.' >&2; exit 1; }
cd "$root"
[[ "$(git branch --show-current)" == v2/rebuild ]] || { echo 'Expected v2/rebuild.' >&2; exit 1; }
git merge-base --is-ancestor 4c2c58b HEAD || { echo 'Expected Select checkpoint 4c2c58b in history.' >&2; exit 1; }
for path in projects/core/src/public-api.ts unit-tests/core/tsconfig.json e2e/core-hardening/playwright.config.ts e2e/core-hardening/core-browser.spec.ts; do
  [[ -f "$path" ]] || { echo "Missing $path; complete prior batches first." >&2; exit 1; }
done
for cmd in node pnpm npm tar; do command -v "$cmd" >/dev/null || { echo "Missing command: $cmd" >&2; exit 1; }; done
logdir="$HOME/Downloads/Rivinia-QA-Logs"
mkdir -p "$logdir"
report="$(mktemp -d "$logdir/core-retention-XXXXXX")"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
exec > >(tee "$report/retention.log") 2>&1
export NO_COLOR=1 FORCE_COLOR=0
export RIVINIA_ROOT="$root" RIVINIA_AUDIT_DIR="$work" RIVINIA_AUDIT_REPORT="$report"
printf 'Core retention isolation | HEAD %s\nReport: %s\n' "$(git rev-parse --short HEAD)" "$report"
pnpm exec ng build core
mapfile -t modules < <(find "$root/dist/core/fesm2022" -maxdepth 1 -type f -name '*.mjs' | sort)
[[ ${#modules[@]} == 1 ]] || { echo 'Expected exactly one Core FESM module.'; exit 1; }
export RIVINIA_CORE_MODULE="${modules[0]}"
cat > "$work/browser-lifecycle.mjs" <<'JS'
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync, createWriteStream } from 'node:fs';
import { once } from 'node:events';
const root = process.env.RIVINIA_ROOT;
const report = process.env.RIVINIA_AUDIT_REPORT;
const require = createRequire(resolve(root, 'package.json'));
const { chromium } = require('@playwright/test');
const modulePath = process.env.RIVINIA_CORE_MODULE;
const results = [];
let errors = 0;
let review = false;
const fixture = '<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font:14px sans-serif}button{display:block;width:120px;height:32px}section{width:240px;height:80px;margin:40px}#host{display:flow-root}</style></head><body><main id="host"></main></body></html>';
async function sample(cdp, label) {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const heap = await cdp.send('Runtime.getHeapUsage');
  const dom = await cdp.send('Memory.getDOMCounters');
  return { label, usedBytes: heap.usedSize, totalBytes: heap.totalSize, ...dom };
}
async function snapshot(cdp, name) {
  if (process.env.RIVINIA_HEAP_SNAPSHOTS !== '1') return;
  const stream = createWriteStream(resolve(report, `${name}.heapsnapshot`));
  const append = ({ chunk }) => stream.write(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', append);
  try {
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  } finally {
    cdp.off('HeapProfiler.addHeapSnapshotChunk', append);
    stream.end();
    await once(stream, 'finish');
  }
}
const kinds = ['scope', 'timer', 'animation', 'overlay', 'position', 'visibility', 'media', 'lock'];
const cases = [
  { name: 'none', retain: 'none', isolated: false },
  { name: 'all', retain: 'all', isolated: false },
  ...kinds.map(kind => ({ name: kind, retain: kind, isolated: false })),
  { name: 'media-isolated-callback', retain: 'media', isolated: true },
  { name: 'all-isolated-callback', retain: 'all', isolated: true },
];
for (const scenario of cases) {
  const { name } = scenario;
  const engine = chromium;
  const record = { browser: name, samples: [], batches: [] };
  results.push(record);
  let browser;
  try {
    browser = await engine.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));
    await page.route('http://rivinia.test/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/core.mjs') await route.fulfill({ path: modulePath, contentType: 'text/javascript' });
      else if (path === '/') await route.fulfill({ body: fixture, contentType: 'text/html' });
      else await route.fulfill({ status: 404, body: 'Not found' });
    });
    await page.goto('http://rivinia.test/');
    await page.evaluate(async ({ retain: retainKind, isolated }) => {
      const core = await import('/core.mjs');
      const host = document.querySelector('#host');
      if (!host) throw new Error('Missing host');
      const retired = [];
      const counters = { cycles: 0, disposedHandles: 0, lateCallbacks: 0, errors: [], observers: { MutationObserver: 0, ResizeObserver: 0, IntersectionObserver: 0 } };
      // Track instances that have observed and have not since disconnected. WeakSet
      // avoids holding observers alive for the sake of the audit. Not a GC proof.
      for (const name of Object.keys(counters.observers)) {
        const proto = window[name].prototype;
        const active = new WeakSet();
        const observe = proto.observe;
        const disconnect = proto.disconnect;
        proto.observe = function (...args) {
          const result = Reflect.apply(observe, this, args);
          if (!active.has(this)) { active.add(this); counters.observers[name]++; }
          return result;
        };
        proto.disconnect = function (...args) {
          const result = Reflect.apply(disconnect, this, args);
          if (active.delete(this)) counters.observers[name]--;
          return result;
        };
      }
      const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
      const pause = async () => { await frame(); await frame(); await new Promise((done) => setTimeout(done, 0)); };
      const verify = (value, message) => { if (!value) throw new Error(message); };
      const bodyStyle = document.body.style.cssText;
      const rootStyle = document.documentElement.style.cssText;
      const onError = (error) => counters.errors.push(String(error));
      function independentNotify(state) {
        return () => { if (state.closed) counters.lateCallbacks++; };
      }
      async function run(count, retain) {
        for (let i = 0; i < count; i++) {
          const section = document.createElement('section');
          const origin = document.createElement('button');
          origin.textContent = 'Origin';
          const panel = document.createElement('div');
          panel.setAttribute('popover', 'manual');
          panel.style.cssText = 'position:fixed;inset:auto;margin:0;width:100px;height:50px';
          const initialInsets = ['left','top','right','bottom'].map((key) => [panel.style.getPropertyValue(key), panel.style.getPropertyPriority(key)]);
          section.append(origin, panel);
          host.append(section);
          let closed = false;
          const callbackState = { closed: false };
          const notify = isolated ? independentNotify(callbackState) : () => { if (closed) counters.lateCallbacks++; };
          const scope = core.createResourceScope();
          core.raiseManualPopover(panel);
          const overlay = core.registerDocumentOverlay({ panel, origin, parentId: null, kind: 'interactive', dismissOnEscape: true, dismissOnOutside: true, onDismiss: notify });
          const position = core.connectFixedPosition({ origin, panel, placement: 'bottom-start', gap: 4, onError });
          const visibility = core.observeElementVisibility({ element: origin, onChange: notify, onError });
          const media = core.observeMediaQuery(window, '(min-width: 500px)', notify);
          const lock = core.acquireScrollLock(document);
          // Let actual observer callbacks run on a sample of active cycles.
          if (i % 25 === 0) await pause();
          position.requestUpdate();
          visibility.requestUpdate();
          const timer = core.scheduleTimeout(scope, window, notify, 0);
          const animation = core.scheduleAnimationFrame(scope, window, notify);
          scope.dispose();
          visibility.dispose();
          position.dispose();
          overlay.dispose();
          media.dispose();
          lock.dispose();
          closed = true;
          callbackState.closed = true;
          panel.hidePopover();
          verify(!panel.matches(':popover-open'), 'Native popover still open');
          const after = ['left','top','right','bottom'].map((key) => [panel.style.getPropertyValue(key), panel.style.getPropertyPriority(key)]);
          verify(JSON.stringify(after) === JSON.stringify(initialInsets), 'Position styles not restored');
          verify(document.body.style.cssText === bodyStyle && document.documentElement.style.cssText === rootStyle, 'Scroll lock styles not restored');
          section.remove();
          const handles = [scope, timer, animation, overlay, position, visibility, media, lock];
          verify(handles.every((handle) => handle.disposed), 'Handle still active');
          counters.disposedHandles += handles.length;
          if (retain && retainKind === 'all') retired.push(...handles);
          else if (retain && retainKind !== 'none') {
            const named = { scope, timer, animation, overlay, position, visibility, media, lock };
            retired.push(named[retainKind]);
          }
          counters.cycles++;
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
          // Request again after retirement; no work should be reactivated.
          position.requestUpdate();
          visibility.requestUpdate();
          verify(Object.values(counters.observers).every((n) => n === 0), `Observer not disconnected: ${JSON.stringify(counters.observers)}`);
        }
        await pause();
        verify(host.childElementCount === 0, 'Fixture nodes remain attached');
        verify(counters.lateCallbacks === 0, 'Late callback after disposal');
        verify(counters.errors.length === 0, `Core errors: ${counters.errors.join('; ')}`);
        return { ...counters, observers: { ...counters.observers }, retainedHandles: retired.length, attachedNodes: host.childElementCount };
      }
      globalThis.__riviniaFinalAudit = { run, async release() { retired.length = 0; await pause(); } };
    }, scenario);
    const cdp = await context.newCDPSession(page);
    if (cdp) await cdp.send('HeapProfiler.enable');
    record.warmup = await page.evaluate(() => globalThis.__riviniaFinalAudit.run(50, false));
    if (cdp) { record.samples.push(await sample(cdp, 'warm-baseline')); if (name === 'all') await snapshot(cdp, 'all-baseline'); }
    for (let i = 1; i <= 2; i++) {
      const batch = await page.evaluate(() => globalThis.__riviniaFinalAudit.run(100, true));
      record.batches.push(batch);
      if (cdp) record.samples.push(await sample(cdp, `retained-${i * 100}`));
      console.log(`${name}: ${i * 100}/200 cycles; observers=${JSON.stringify(batch.observers)}; retained handles=${batch.retainedHandles}`);
    }
    const growth = record.samples.at(-1).nodes - record.samples[0].nodes;
    if (name === 'all' || growth > 20) await snapshot(cdp, `${name}-retained`);
    await page.evaluate(() => globalThis.__riviniaFinalAudit.release());
    if (cdp) {
      const final = await sample(cdp, 'after-release');
      record.samples.push(final);
      if (name === 'all') await snapshot(cdp, 'all-after-release');
      const baseline = record.samples[0];
      const retained = record.samples.at(-2);
      record.deltas = { finalHeapBytes: final.usedBytes - baseline.usedBytes, finalNodes: final.nodes - baseline.nodes, finalListeners: final.jsEventListeners - baseline.jsEventListeners, finalDocuments: final.documents - baseline.documents, retainedNodes: retained.nodes - baseline.nodes, retainedListeners: retained.jsEventListeners - baseline.jsEventListeners, retainedHeapBytes: retained.usedBytes - baseline.usedBytes };
      // These are review heuristics, not leak proofs or production limits.
      // Retained handles legitimately consume heap, but should not keep hundreds of fixture nodes.
      const d = record.deltas;
      record.review = d.finalNodes > 20 || d.finalListeners > 5 || d.finalDocuments > 0 || d.retainedNodes > 20 || d.retainedListeners > 20 || d.finalHeapBytes > Math.max(1024 * 1024, baseline.usedBytes * 0.25);
      review ||= record.review;
      console.log(`${name} post-GC samples:`, JSON.stringify(record.samples));
      console.log(`${name} deltas:`, JSON.stringify(record.deltas), 'review:', record.review);
    }
    assert.deepEqual(pageErrors, [], `${name}: uncaught page errors`);
    record.status = 'passed';
  } catch (error) {
    errors++;
    record.status = 'failed';
    record.error = String(error?.stack ?? error);
    console.error(`${name}: ${record.error}`);
  } finally {
    if (browser) await browser.close();
  }
  writeFileSync(resolve(report, 'retention-isolation.json'), JSON.stringify({ results, errors, review }, null, 2) + '\n');
}
console.table(results.map(r => ({
  scenario: r.browser, status: r.status,
  retainedNodes: r.deltas?.retainedNodes, releasedNodes: r.deltas?.finalNodes,
  retainedBytes: r.deltas?.retainedHeapBytes, releasedBytes: r.deltas?.finalHeapBytes
})));
if (errors) process.exitCode = 1;
else if (review) process.exitCode = 2;
JS
node --check "$work/browser-lifecycle.mjs"
rc=0
node "$work/browser-lifecycle.mjs" || rc=$?
printf '\nReport: %s\nExit 2 = retention review; exit 1 = execution failure.\n' "$report"
exit "$rc"
