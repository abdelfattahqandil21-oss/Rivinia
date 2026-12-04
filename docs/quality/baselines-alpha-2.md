# Alpha 2 quality baselines

Snapshot: 2026-12-04. Toolchain: Node 24.21.0, pnpm 12.18.0, Angular 22.3.0.
Browser evidence is from the recorded Chromium/Firefox/WebKit campaigns unless
the row names a single engine. These are starting baselines, not competitor
claims. An application total is not reported as a package contribution.

| Library | Runtime/accessibility/lifecycle baseline | Actual consumer bundle evidence | Alpha limitation |
| --- | --- | --- | --- |
| Core | 210 unit and 27 browser tests; three engines × 1,000 measured cycles; zero final DOM/listener/document deltas; packed Node SSR and TS consumer pass. | Packed root-entry consumer: +438 raw / +197 gzip / +176 Brotli JS bytes. | Physical AT review deferred; transformed clipping remains unsupported. |
| Env | 63 unit tests; packed Linux schematic lifecycle, explicit mapping/scalar `ng add`, exact revert; type-only root has zero runtime exports/imports. | Packed type-only root import: 0 JS/CSS delta in the optimized consumer. CLI schematic bundle contribution is separate. | Linux only verified. Windows/macOS and interactive prompt behavior are not claimed. |
| HTTP | Packed strict TS/AOT/prerender and three-engine transport/lifecycle browser evidence passed. | Packed root-entry consumer (`joinUrl`): +141 raw / +85 gzip / +66 Brotli JS bytes. | No package-owned UI. |
| i18n | Packed key/ICU consumers, SSR/hydration, three-engine browser and scoped Axe evidence passed. | Packed root-entry consumer (`formatIcu`): +7,777 raw / +2,621 gzip / +2,325 Brotli JS bytes. | Manual AT and the wider locale matrix are deferred. |
| Theme | Packed CSS/toggle consumer, SSR/hydration, three-engine keyboard and scoped Axe evidence passed. | Packed `./theme.css` consumer: +10,776 raw / +1,849 gzip / +1,494 Brotli CSS bytes; 0 JS delta. | Physical AT and complete framework/forced-colors review are deferred. |
| Select | 84 unit, 36 acceptance, 108 diagnostic browser cases; focused Forms/Listbox/remote subset 12/12; mobile emulation, Arabic RTL, IME and Axe evidence. | Packed `./ui` consumer: +158,957 raw / +42,483 gzip / +37,319 Brotli JS bytes. | Physical mobile and manual AT deferred. |
| Table | 57 source/packed unit tests; 70 browser passes plus one approved hydration-retention deferral. New 35-sample headless replay: 10k sort+slice p95 7.897 ms; pagination slice p95 0.018 ms; virtual 10k scroll p95 22.5 ms with fewer than 20 rendered rows. | Packed `./ui` minimal-shell consumer: +131,794 raw / +39,926 gzip / +35,086 Brotli JS bytes. Existing feature fixture measured +105,421 / +32,591 / +28,622 B under a different workload; see `specs/table/verification.md`. | Hydrated `segmentHeads` retention remains the narrow approved exception; manual AT deferred. |
| Toast | 15 source/packed unit tests; 42 browser tests across three engines; 100-cycle Chromium run retained zero retired toast nodes. | Packed `./ui` consumer: +81,897 raw / +26,357 gzip / +23,103 Brotli JS bytes. | Physical AT and full installed CSS-framework cascade deferred. |
| Modal | 45 browser tests; 100-cycle Chromium run retained zero retired dialog nodes; nested overlay, focus and reduced-motion flows covered. | Packed `./ui` consumer: +87,432 raw / +26,626 gzip / +23,476 Brotli JS bytes. | Physical AT deferred. |
| Datepicker | 19 package plus 376 regression unit tests; 54 browser tests; packed prerender/hydration and consumer smoke passed. Popup sizing cleanup regression passes 10 open/close cycles with listener/observer counts restored. | Packed `./ui` consumer: +126,374 raw / +39,813 gzip / +34,887 Brotli JS bytes. The separate styled multi-package consumer adds 22,292 raw / 4,045 gzip / 3,497 Brotli CSS bytes and 0 JS bytes; this is a cascade delta, not Datepicker-only. [Raw comparison](results/datepicker-packed-multipackage-alpha-2.json). | Physical device and manual AT deferred. |

## Standardized consumer measurement

The per-entry figures above come from the same optimized Angular application
shell, built once empty and once with the exact hash-verified release tarball.
The candidate references one representative package root, UI, type-only or CSS
entry and keeps identical bootstrap/probe code. UI entries are referenced from
the app; their compiled template and styles are retained by the consumer build.
Except for the Theme CSS case, library CSS is not separately imported. Each
result records initial/lazy JS and CSS per-file raw/gzip/Brotli sizes, package
tarball hashes, toolchain and source head in
[`results/consumer-bundles-alpha-2-2026-12-04.json`](results/consumer-bundles-alpha-2-2026-12-04.json).
The reusable fixture command is `node
tooling/quality/measure-alpha-consumer-baselines.mjs` after the release preflight
produces its hash-verified tarballs. These are first representative-entry
baselines, not claims about every secondary entry or a full consumer route.

## Table performance acceptance

Owner-accepted alpha policy:

- At 10,000 rows, each measured headless processing stage p95 is at most
  16.7 ms; pagination-only slice p95 is at most 1 ms.
- Report pagination UI rendering separately; no absolute pagination-render
  threshold is set by this policy.
- Full-DOM rendering uses an equivalent-baseline/no-unexplained-regression
  guard. There is no public full-DOM row cap. Document the measured large-data
  cost and recommend pagination or virtualization for large collections.
- The 10,000-row virtual path must keep rendered rows bounded by viewport plus
  overscan and scroll-update p95 at or below 50 ms.
- An initial-render target of 50 ms is not an approved requirement.

The targeted 2026-12-04 headless rerun used 35 warm samples per case and
reported median/p95 in milliseconds:

| Rows | Identity validation | Sort + page slice | Filter + slice | Search + slice | Pagination slice |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1,000 | 0.135 / 0.291 | 0.492 / 2.163 | 0.105 / 0.261 | 0.178 / 0.675 | 0.008 / 0.024 |
| 10,000 | 0.908 / 2.457 | 4.075 / 7.897 | 0.828 / 1.635 | 1.387 / 2.578 | 0.006 / 0.018 |

These are headless data-operation costs, not Angular rendering or layout. Raw
samples and MAD are in
[`results/table-headless-alpha-2-2026-12-04.json`](results/table-headless-alpha-2-2026-12-04.json).

Recorded controlled full-DOM total baseline → current: 1,000 rows median/p95
163.4/177.4 → 166.6/177.1 ms; 10,000 rows 1,729.9/2,288.7 →
1,706.9/2,403.9 ms. The 10,000-row p95 has only six paired samples and is
noisy; the 5% p95 increase is below the existing proposed noise-aware guard.
This result is disclosed rather than described as an improvement. Headless
processing and virtual results above satisfy their accepted alpha thresholds.

## Baseline closure backlog

Every release library now has one measured packed-consumer entry delta. The
stable-quality backlog adds deeper headless/UI/root/secondary-entry variants,
lazy-route attribution, tree-shaking proofs, an Env CLI-only footprint, and
regression budgets after repeated stable baselines. These improvements do not
block the authorized alpha.
