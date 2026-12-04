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
logdir="${RIVINIA_QA_LOG_DIR:-$HOME/.local/state/rivinia/qa/core}"
mkdir -p "$logdir"
report="$(mktemp -d "$logdir/core-final-XXXXXX")"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
exec > >(tee "$report/final.log") 2>&1
export NO_COLOR=1 FORCE_COLOR=0
export RIVINIA_ROOT="$root" RIVINIA_AUDIT_DIR="$work" RIVINIA_AUDIT_REPORT="$report"
printf 'Core final audit | HEAD %s\nReport: %s\n' "$(git rev-parse --short HEAD)" "$report"
node --version; pnpm --version
# Record source and index state; compare after audit. Does not require a clean working tree.
git status --short > "$report/git-before.txt"
git diff --binary > "$work/unstaged-before.patch"
git diff --cached --binary > "$work/staged-before.patch"
git diff HEAD -- projects/core > "$report/core-source-diff.txt"
failed=0
check() {
  local label="$1"; shift
  printf '\n--- %s ---\n' "$label"
  if "$@"; then printf 'PASS: %s\n' "$label"; else local rc=$?; printf 'FAIL: %s (exit %s)\n' "$label" "$rc"; failed=1; fi
}
check 'Core unit TypeScript' pnpm exec tsc --noEmit -p unit-tests/core/tsconfig.json
check 'Browser TypeScript' pnpm exec tsc --noEmit -p e2e/core-hardening/tsconfig.json
check 'Core scoped ESLint' pnpm exec eslint projects/core/src unit-tests/core e2e/core-hardening --max-warnings=0
check 'Core scoped Prettier' pnpm exec prettier --check projects/core/src unit-tests/core e2e/core-hardening
check 'Workspace governance' pnpm run check:governance
check 'Full Core unit regression' pnpm exec vitest run unit-tests/core --reporter=dot
check 'Core package build' pnpm exec ng build core
if (( failed )); then echo "FINAL AUDIT BLOCKED: static/unit/build failure. Report: $report"; exit 1; fi
mapfile -t modules < <(find "$root/dist/core/fesm2022" -maxdepth 1 -type f -name '*.mjs' | sort)
if (( ${#modules[@]} != 1 )); then echo 'Expected exactly one Core FESM module.'; exit 1; fi
export RIVINIA_CORE_MODULE="${modules[0]}"
check 'Existing Core browser regression (all three engines)' pnpm exec playwright test --config=e2e/core-hardening/playwright.config.ts
# Pack locally, without install, lifecycle scripts, registry access, or publish.
check 'Local offline npm pack' npm pack --offline --ignore-scripts --pack-destination "$work" "$root/dist/core"
if (( failed )); then echo "FINAL AUDIT BLOCKED: browser/pack failure. Report: $report"; exit 1; fi
mapfile -t archives < <(find "$work" -maxdepth 1 -type f -name '*.tgz' | sort)
[[ ${#archives[@]} == 1 ]] || { echo 'Expected exactly one packed archive.'; exit 1; }
mkdir -p "$work/consumer/node_modules/@rivinia/core"
tar -xzf "${archives[0]}" --strip-components=1 -C "$work/consumer/node_modules/@rivinia/core"
# Use existing workspace tslib only, no package installation.
ln -s "$root/node_modules/tslib" "$work/consumer/node_modules/tslib"
export RIVINIA_PACK_FILE="${archives[0]}"
cat > "$work/consumer/package-audit.mjs" <<'JS'
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { createRequire } from 'node:module';

const expected = [
  'resolvePlatformContext', 'composedParent', 'composedContains', 'createResourceScope',
  'createOwnershipTree', 'resolveNavigation', 'createNavigationIndex', 'scheduleTimeout',
  'scheduleAnimationFrame', 'computePosition', 'createOverlayCoordinator',
  'registerDocumentOverlay', 'raiseManualPopover', 'connectFixedPosition',
  'resolveClippingBounds', 'focusFirstEligible', 'acquireScrollLock', 'revealInScrollContainer',
  'createCollectionRegistry', 'resolveTypeahead', 'createLatestOperation', 'observeMediaQuery',
  'createDiagnosticTrace', 'observeActiveNativeModal', 'observeElementVisibility',
].sort();
const root = process.env.RIVINIA_ROOT;
const report = process.env.RIVINIA_AUDIT_REPORT;
const require = createRequire(resolve(root, 'package.json'));
const ts = require('typescript');
const pkgPath = fileURLToPath(import.meta.resolve('@rivinia/core/package.json'));
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const packageRoot = dirname(pkgPath);
const sourcePkg = JSON.parse(readFileSync(resolve(root, 'projects/core/package.json'), 'utf8'));
assert.equal(pkg.name, '@rivinia/core');
assert.equal(pkg.version, sourcePkg.version);
assert.equal(pkg.sideEffects, false);
assert.deepEqual(Object.keys(pkg.exports).sort(), ['.', './package.json']);
assert.deepEqual(Object.keys(pkg.dependencies ?? {}).sort(), ['tslib']);
assert.deepEqual(Object.keys(pkg.peerDependencies ?? {}), []);
assert.equal(pkg.dependencies.tslib, sourcePkg.dependencies.tslib);
const entry = pkg.exports['.'];
assert.equal(typeof entry.types, 'string');
assert.equal(typeof entry.default, 'string');
const typesPath = resolve(packageRoot, entry.types);
const codePath = resolve(packageRoot, entry.default);
assert.ok(statSync(typesPath).size > 0, 'missing declarations');
const code = readFileSync(codePath);
const ast = ts.createSourceFile(codePath, code.toString('utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const imports = [];
function visit(node) {
  if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
    assert.ok(ts.isStringLiteral(node.moduleSpecifier));
    imports.push(node.moduleSpecifier.text);
  }
  if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
    assert.ok(node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]), 'nonliteral module load');
    imports.push(node.arguments[0].text);
  }
  ts.forEachChild(node, visit);
}
visit(ast);
assert.ok(imports.every((name) => name === 'tslib'), `Unexpected runtime dependencies: ${imports.join(', ')}`);
// A real Node import via the packed package's public entry; no DOM shims.
assert.equal(typeof globalThis.window, 'undefined');
assert.equal(typeof globalThis.document, 'undefined');
const core = await import('@rivinia/core');
assert.deepEqual(Object.keys(core).sort(), expected);
for (const name of expected) assert.equal(typeof core[name], 'function', name);
assert.deepEqual(core.resolvePlatformContext(null), { kind: 'server' });
const scope = core.createResourceScope();
let released = 0;
scope.own(() => { released++; });
scope.dispose();
assert.equal(released, 1);
const tree = core.createOwnershipTree();
const parent = tree.register(null);
const child = tree.register(parent);
assert.deepEqual(tree.removeSubtree(parent), [child, parent]);
const operation = core.createLatestOperation();
const first = operation.start();
const second = operation.start();
assert.equal(first.signal.aborted, true);
assert.equal(second.finish(), true);
operation.dispose();
const bytes = { fesm: code.length, gzip: gzipSync(code).length, brotli: brotliCompressSync(code).length, declarations: statSync(typesPath).size, packed: statSync(process.env.RIVINIA_PACK_FILE).size };
const result = { package: pkg.name, version: pkg.version, exports: expected, imports: [...new Set(imports)], bytes, nodeSsrSmoke: 'passed' };
writeFileSync(resolve(report, 'package-audit.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
JS
cat > "$work/consumer/consumer.mts" <<'TS'
import { createResourceScope, createOwnershipTree, resolvePlatformContext, connectFixedPosition, observeElementVisibility, registerDocumentOverlay, createLatestOperation, createCollectionRegistry, createNavigationIndex, computePosition, createDiagnosticTrace } from '@rivinia/core';
import type { ResourceHandle, ResourceScope, OwnershipId, OwnershipTree, PlatformContext, FixedPositionOptions, FixedPositionHandle, ElementVisibilityOptions, ElementVisibilityHandle, DocumentOverlayOptions, DocumentOverlayHandle, OperationHandle, PositionOptions, PositionResult, DiagnosticTrace } from '@rivinia/core';
const scope: ResourceScope = createResourceScope();
const handle: ResourceHandle = scope.own(() => {});
const tree: OwnershipTree = createOwnershipTree();
const id: OwnershipId = tree.register(null);
const platform: PlatformContext = resolvePlatformContext(null);
const operation: OperationHandle = createLatestOperation().start();
function position(options: FixedPositionOptions): FixedPositionHandle { return connectFixedPosition(options); }
function visibility(options: ElementVisibilityOptions): ElementVisibilityHandle { return observeElementVisibility(options); }
function overlay(options: DocumentOverlayOptions): DocumentOverlayHandle { return registerDocumentOverlay(options); }
function geometry(options: PositionOptions): PositionResult { return computePosition(options); }
// Validate that the remaining public values and types resolve without Angular installed.
export { scope, handle, tree, id, platform, operation, position, visibility, overlay, geometry, createCollectionRegistry, createNavigationIndex, createDiagnosticTrace };
export type { DiagnosticTrace };
TS
check 'Packed API, dependency boundary, Node SSR and size baseline' node "$work/consumer/package-audit.mjs"
check 'Packed consumer TypeScript without Angular' bash -c 'cd "$RIVINIA_AUDIT_DIR/consumer" && "$RIVINIA_ROOT/node_modules/.bin/tsc" --ignoreConfig --noEmit --strict --target es2022 --module nodenext --moduleResolution nodenext --lib es2022,dom consumer.mts'
if (( failed )); then echo "FINAL AUDIT BLOCKED: package/SSR failure. Report: $report"; exit 1; fi
cat > "$work/browser-lifecycle.mjs" <<'JS'
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFileSync, createWriteStream } from 'node:fs';
import { once } from 'node:events';
const root = process.env.RIVINIA_ROOT;
const report = process.env.RIVINIA_AUDIT_REPORT;
const require = createRequire(resolve(root, 'package.json'));
const { chromium, firefox, webkit } = require('@playwright/test');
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
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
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
    await page.evaluate(async () => {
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
          const notify = () => { if (closed) counters.lateCallbacks++; };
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
          panel.hidePopover();
          verify(!panel.matches(':popover-open'), 'Native popover still open');
          const after = ['left','top','right','bottom'].map((key) => [panel.style.getPropertyValue(key), panel.style.getPropertyPriority(key)]);
          verify(JSON.stringify(after) === JSON.stringify(initialInsets), 'Position styles not restored');
          verify(document.body.style.cssText === bodyStyle && document.documentElement.style.cssText === rootStyle, 'Scroll lock styles not restored');
          section.remove();
          const handles = [scope, timer, animation, overlay, position, visibility, media, lock];
          verify(handles.every((handle) => handle.disposed), 'Handle still active');
          counters.disposedHandles += handles.length;
          if (retain) retired.push(...handles);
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
    });
    const cdp = name === 'chromium' ? await context.newCDPSession(page) : null;
    if (cdp) await cdp.send('HeapProfiler.enable');
    record.warmup = await page.evaluate(() => globalThis.__riviniaFinalAudit.run(50, false));
    if (cdp) { record.samples.push(await sample(cdp, 'warm-baseline')); await snapshot(cdp, 'chromium-baseline'); }
    for (let i = 1; i <= 5; i++) {
      const batch = await page.evaluate(() => globalThis.__riviniaFinalAudit.run(200, true));
      record.batches.push(batch);
      if (cdp) record.samples.push(await sample(cdp, `retained-${i * 200}`));
      console.log(`${name}: ${i * 200}/1000 cycles; observers=${JSON.stringify(batch.observers)}; retained handles=${batch.retainedHandles}`);
    }
    await page.evaluate(() => globalThis.__riviniaFinalAudit.release());
    if (cdp) {
      const final = await sample(cdp, 'after-release');
      record.samples.push(final);
      await snapshot(cdp, 'chromium-after-release');
      const baseline = record.samples[0];
      const retained = record.samples.at(-2);
      record.deltas = { finalHeapBytes: final.usedBytes - baseline.usedBytes, finalNodes: final.nodes - baseline.nodes, finalListeners: final.jsEventListeners - baseline.jsEventListeners, finalDocuments: final.documents - baseline.documents, retainedNodes: retained.nodes - baseline.nodes, retainedListeners: retained.jsEventListeners - baseline.jsEventListeners, retainedHeapBytes: retained.usedBytes - baseline.usedBytes };
      // These are review heuristics, not leak proofs or production limits.
      // Retained handles legitimately consume heap, but should not keep hundreds of fixture nodes.
      const d = record.deltas;
      record.review = d.finalNodes > 20 || d.finalListeners > 5 || d.finalDocuments > 0 || d.retainedNodes > 100 || d.retainedListeners > 20 || d.finalHeapBytes > Math.max(1024 * 1024, baseline.usedBytes * 0.25);
      review ||= record.review;
      console.log('Chromium post-GC samples:', JSON.stringify(record.samples));
      console.log('Chromium deltas:', JSON.stringify(record.deltas), 'review:', record.review);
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
  writeFileSync(resolve(report, 'browser-lifecycle.json'), JSON.stringify({ results, errors, review }, null, 2) + '\n');
}
if (errors) process.exitCode = 1;
else if (review) process.exitCode = 2;
JS
printf '\n--- Browser lifecycle stress & Chromium post-GC metrics ---\n'
lifecycle_rc=0
node "$work/browser-lifecycle.mjs" || lifecycle_rc=$?
if (( lifecycle_rc == 0 )); then echo 'PASS: browser lifecycle and heap screening'; elif (( lifecycle_rc == 2 )); then echo 'REVIEW: lifecycle passed but Chromium heap/DOM growth needs inspection'; else echo 'FAIL: browser lifecycle'; failed=1; fi
printf '\n--- Git safety check ---\n'
git status --short > "$report/git-after.txt"
git diff --binary > "$work/unstaged-after.patch"
git diff --cached --binary > "$work/staged-after.patch"
check 'Working tree status unchanged' cmp "$report/git-before.txt" "$report/git-after.txt"
check 'Tracked worktree changes unchanged' cmp "$work/unstaged-before.patch" "$work/unstaged-after.patch"
check 'Staging area unchanged' cmp "$work/staged-before.patch" "$work/staged-after.patch"
cat "$report/git-after.txt"
status='INDEPENDENT VERIFICATION PASSED; consumer integration and formal sign-off pending'
if (( failed )); then status='BLOCKED: verification failure'; elif (( lifecycle_rc == 2 )); then status='REVIEW REQUIRED: heap/DOM screening flagged growth'; fi
cat > "$report/signoff-draft.md" <<EOF
# Rivinia Core — final independent audit

- HEAD: $(git rev-parse HEAD)
- Date: $(date -Iseconds)
- Status: $status
- Evidence: final.log, package-audit.json, browser-lifecycle.json.
- Scope: existing unit and browser regressions, packed public runtime exports and type consumer, Node SSR smoke, FESM/package sizes, 1,000 measured lifecycles plus 50 warmup per engine, Chromium post-GC heap/DOM screening.
- Limitations: no exhaustive leak proof; CDP metrics are Chromium-only; thresholds are review heuristics; bundle sizes are raw package measurements rather than consumer tree-shaken costs. No Angular hydration or consumer integration is claimed by this audit.
- Deferred design: no speculative features; no live ownership reparenting; position-only layout shifts require explicit invalidation under current contract; unsupported transform/closed shadow-root cases retain existing documented boundaries.
- Next: review evidence, record accepted limitations in repository documentation, explicitly approve a Core test checkpoint, then Select integration. New Core capabilities require demonstrated generic consumer needs and independent regression tests.
EOF
printf '\n%s\nReport: %s\nNo commit, push or publish performed.\n' "$status" "$report"
if (( failed )); then exit 1; fi
if (( lifecycle_rc == 2 )); then exit 2; fi
