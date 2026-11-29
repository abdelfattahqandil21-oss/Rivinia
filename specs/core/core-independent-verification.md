# Core independent verification — 2.0.0-alpha.2

Date: 2026-11-29

Select checkpoint: `4c2c58bf226ad4f3d89e232a336c6c135dc341fb`.
The verified Core candidate includes the subsequent media-query retention fix and new tests, not just that checkpoint.

Status: INDEPENDENT VERIFICATION PASSED; consumer integration and release sign-off pending.

## Evidence

- Local audit report: `core-final-dxJHfY`.
- Retention isolation report: `core-retention-oNxeIO`.
- Fix log: `core-media-fix-ExKXaV.log`.
- Toolchain: Node 24.21.0, pnpm 12.18.0, Vitest 5.1.2.
- Unit regression: 207 passed across 26 files (145 original tests plus 62 new tests).
- Browser regression: 27 passed, nine per Chromium, Firefox and WebKit.
- Retention isolation: 12 scenarios passed without a screening warning.
- Lifecycle stress: 1,000 measured cycles plus 50 warmup cycles per engine; 25,200 disposed handles including warmup across three engines.
- TypeScript, scoped ESLint, scoped Prettier, workspace governance, package build and offline pack passed.
- Packed Node SSR smoke and TypeScript consumer without Angular passed.
- Runtime exports: 24; external module imports in FESM: zero.

## Media-query retention correction

The original Chromium stress audit retained 4,000 additional DOM nodes while holding 8,000 retired handles. Isolation implicated media-query subscriptions with a consumer callback capturing DOM. The correction separates the handle from the subscription closure, clears the release reference and clears the callback on disposal, preserving the last match state and existing public signature.

The unchanged isolation scenarios and final audit were repeated. Chromium reported nine DOM nodes throughout the 1,000 measured cycles, including while retaining 8,000 disposed handles. Final deltas were zero nodes, listeners and documents, and 80,348 used heap bytes after releasing handles. Two functional retirement regression tests were added. Browser lifecycle checks passed on all three engines; CDP heap/DOM measurements were Chromium-only.

## Package measurements

| Metric | Before (bytes) | After (bytes) |
| --- | ---: | ---: |
| FESM | 55414 | 55684 |
| Gzip | 13521 | 13598 |
| Brotli | 11751 | 11808 |
| Declarations | 12305 | 12305 |
| Packed archive | 48277 | 48583 |

These are full-package measurements, not tree-shaken consumer costs.

## Decisions and remaining gates

- Freeze the current feature baseline; add generic capabilities only for demonstrated consumer needs.
- No live ownership reparenting. Position-only layout shifts require explicit invalidation under the current contract. Existing unsupported transform and closed shadow-root boundaries remain unchanged.
- Heap screening is not an exhaustive proof of leak freedom. Retain the same audit and isolation scenarios for future regression checks.
- Select integration, Angular hydration, consumer lifecycle and memory checks, accessibility and cross-library integration remain separate gates.
- No npm publication or release authorization is implied by this independent verification.

## Repeat verification

From the repository root, using the audit scripts retained under `tooling/core`:

```bash
bash tooling/core/core-hardening-retention-isolation.sh
bash tooling/core/core-hardening-batch-08-09-final-audit.sh
```

The scripts are baseline-specific (branch `v2/rebuild`, checkpoint ancestry), use the existing workspace dependencies and installed Playwright browsers, and write local reports under `~/Downloads/Rivinia-QA-Logs`. They do not commit, push or publish. Set `RIVINIA_HEAP_SNAPSHOTS=1` for optional snapshots.
