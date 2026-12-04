# Phase 1 verification checkpoint — 2026-12-04

Target: 2.0.0-alpha.2. Source baseline: `694a7e21da5920beed89b2345a6fba44c8a39e1f` plus the fingerprinted Env correction and Core audit-only correction. Angular 22.3.0, Node 24.21.0, pnpm 12.18.0.

Historical preauthorization checkpoint. The final alpha disposition and package preflight appear at the end of this report and in [current readiness](readiness.md). The status and open gates below record the state before the owner's final release policy; they are not the current alpha readiness decision.

## Executed evidence

- Workspace static verification, strict types, production builds, unit suites, packed consumer and browser matrices passed in the final closure campaign, except the original Core export allowlist failure and Table retention review listed below.
- Env: deterministic complete package, strict schematic and test types, reversal-marker regression, installed schematic lifecycle, fresh explicit mapping and scalar CSV ng add, exact revert passed. Formatter exclusion is a scoped prerequisite, not global suppression. Windows, interactive prompts and unsupported mutation cases are not claimed verified.
- Core: original package-audit failure superseded by the corrected audit on 2026-12-04; 210 unit tests, 27 browser tests, 25 runtime exports, zero FESM imports, packed Node SSR and consumer TypeScript without Angular passed. Three engines completed 1,000 measured lifecycle cycles each; Chromium post-release deltas were zero nodes, listeners and documents and 80,404 bytes of heap. This is screening, not exhaustive leak proof.
- HTTP, i18n and Theme: packed strict TypeScript, AOT, prerender and three-engine browser matrices passed; i18n and Theme scoped Axe checks passed.
- Select: acceptance and diagnostic browser matrices passed in the final campaign.
- Table: 70 browser passes, one deferred hydration-retention test; packed strict TypeScript, AOT and hydration consumer passed. Source and packed units previously passed 57 each. Owner-approved visual development checkpoint is not comprehensive accessibility approval.
- Toast: 42 browser passes; Modal and Toast integration: 45 browser passes. Packed strict TypeScript, AOT and prerender passed.
- Datepicker: separate final explicit-export checkpoint, 19 Datepicker plus 376 regression unit tests, 54 browser passes, packed TypeScript, AOT and prerender. Earlier real-consumer presentation package is not evidence of installation of the final export candidate.

### Final closure follow-up

- Datepicker's current source was rebuilt with `node tooling/datepicker/check-consumer.mjs`: packed public-export and dependency checks, strict TypeScript, Angular AOT, production prerender, and themed/bare builds passed. The Real Consumer vendor archive SHA-256 is `bc8ffef20bd064221c32e3969ab85cc67c70b27743bf40a88f7aa1ddc83beb1e`, matching the final candidate fingerprint above.
- The Real Consumer production build passed against that pinned final Datepicker candidate (`706.23 kB` initial JavaScript, with the existing `500 kB` warning); the build is smoke evidence, not a full consumer accessibility or visual acceptance result.
- Table's sole skipped browser test is `Angular hydration retention after 100 create/destroy cycles` in `e2e/table/performance.spec.ts`. The explicit skip text records the approved upstream Angular `segmentHeads` behavior. The adjacent client-rendered 100-cycle case remains enabled; the strict regression source remains intact.
- The current isolated Table performance evidence remains 100 rows: 18.20 ms median / 26.70 ms p95; 1,000 rows: 140.60 / 217.10 ms; 10,000 rows: 1,989.50 / 2,042.70 ms. Existing controlled before/after comparisons show no approved performance threshold and tail/large-row regressions. Acceptance therefore remains open for owner disposition or further optimization against an approved comparison.
- The earlier archive helper captured the preauthorization working tree. The final release helper now requires a clean committed HEAD, creates a Git archive outside the checkout, and writes an adjacent SHA-256/source manifest; the final archive is generated after release commits.

### Independent engineering closure follow-up

- Modal and Toast retained-node stress: Chromium CDP exercised 100 open/close or create/dismiss cycles per library. Modal retained 0 retired dialog nodes; Toast retained 0 retired toast nodes. Post-GC JS heap deltas were 2,923,056 B and 2,717,968 B respectively and are reported as noisy measurements, not a zero-heap claim. Full Modal suite passed 15/15 and Toast 14/14 in Chromium, including reduced-motion, focus/Escape, mobile emulation, RTL and nested Toast/modal ownership.
- Select: focused Chromium Forms/Listbox/remote acceptance subset passed 12/12. It exercised forms interoperability, pointer and keyboard selection, multiselect semantics, Arabic filtering, disabled options, narrow RTL, axe, and stale/out-of-order remote completion. The broader prior 108-case matrix remains evidence; mobile emulation is not physical-device verification.
- Datepicker: full Chromium suite passed 18/18, including mobile/RTL and input/navigation cases. The Real Consumer was built against the current package candidate in the preceding verification; `/datepicker`, `/select`, `/modal` and `/toast` were opened in system Chrome 156 and visually inspected from actual screenshots. No page errors or obvious layout failures were observed. Consumer checkout was not modified.
- Table: source-level operation timings were separated from render timings. `unit-tests/table/performance.spec.ts` measures identity validation (including duplicate detection), sort plus page slice, filter plus slice, search plus slice, and pagination-only slice. In the final 35-sample rerun, at 1k rows median/p95 were 0.192/0.705, 0.398/3.309, 0.122/0.349, 0.175/0.436 and 0.0088/0.0252 ms; at 10k they were 1.366/5.050, 5.415/14.089, 0.885/2.543, 1.579/4.238 and 0.0073/0.0254 ms. These timings exclude Angular rendering and browser layout.
- Table render benchmark uses the same Chromium process, same production-style fixture, 4 warmups and paired samples. It records fixture generation, render-to-DOM and forced layout barrier separately. Against the pre-hardening artifact, at 1k rows baseline/current total median and p95 were 163.4/177.4 and 166.6/177.1 ms; render-to-DOM 100.9/115.0 and 110.2/119.5 ms; layout 61.0/65.6 and 55.5/64.6 ms. At 10k rows totals were 1729.9/2288.7 and 1706.9/2403.9 ms; render-to-DOM 1004.6/1087.1 and 1081.2/1464.7 ms; layout 687.9/1200.3 and 607.1/937.8 ms. Fixture generation stayed below 3 ms. Six samples at 10k make p95 noisy; do not claim a statistically stable regression improvement.
- Separate 1k/10k Chromium CPU traces showed the work concentrated in JS DOM construction and UpdateLayoutTree/Layout, with low fixture/data processing. Virtualized 10k scrolling was tested separately: 10 data rows rendered, 30 scroll samples, 19.5 ms median / 22.5 ms p95. Existing paginated interaction tests pass independently; pagination-only headless slice cost stayed below 0.04 ms p95 at 10k. This confirms an unvirtualized full-DOM cost; the opt-in virtualized and paginated paths remain bounded.
- Proposed performance admission guard for owner decision (not an approved contract): use the same pinned browser/machine and fixture; at least 30 paired samples for each 1k and 10k path after warmup; report median, p95, MAD; reject a change only when median exceeds 5% and p95 exceeds 10% over baseline and both deltas exceed 2× pooled MAD. For the opt-in virtual path, preserve a viewport-bounded render count and require p95 scroll work below 50 ms. Keep absolute 10k unvirtualized latency as informational until the owner approves supported row counts and a user-facing budget. The proposed 50 ms is a responsiveness screening threshold, not an existing Rivinia contract.
- At this historical checkpoint, readiness remained `TEST_PREPARED` for all ten packages. The owner later authorized alpha-specific deferrals and accepted contracts; the final disposition below supersedes this snapshot without claiming physical-device or manual AT verification.

### Final owner-stage focused checks

- Datepicker packed prerender/hydration browser check: Chromium 1/1 passed. The test asserts server-rendered markup with JavaScript disabled, intercepts the entry script to retain a WeakSet of server nodes, hydrates and opens the date panel, confirms the original custom-element host survived, checks for browser errors, then dismisses the panel. An initial failed attempt expected ISO input while the fixture correctly prerenders `03/12/2026`; the test expectation was corrected, not product code.
- Table theme cascade: existing controlled pagination fixture passed in Chromium 1/1. It verifies the Rivinia theme plus generated Bootstrap adapter, representative Bootstrap variables, application-layer override, consumer control styling and no token leakage to consumer-owned controls. This is a targeted adapter/cascade fixture, not a full Bootstrap installation or all supported-framework matrix.
- No readiness flags were changed. Existing Modal enterprise integration, Select overlay review, Table hydration, reduced-motion/focus lifecycle, and all previously completed suites remain reused evidence rather than rerun.

## Quality engineering program

The centralized ongoing quality specification, alpha-2 per-library evidence
register, and prioritized follow-up backlog are in
[`docs/quality/`](../quality/README.md). The register distinguishes actual
consumer bundle deltas from package artifact sizes and whole-application
totals. The current alpha snapshot measures one hash-verified packed public
entry for every library against a shared optimized Angular shell. Expanded
secondary-entry/tree-shaking scenarios and equivalent competitor comparisons
remain prioritized stable-readiness work, not alpha blockers. No competitor
superiority claim is made.

## Accepted deferral: bounded Angular hydration retention

See [Angular issue #72010](https://github.com/angular/angular/issues/72010) and [Table verification](../../specs/table/verification.md). On the pinned Angular 22.3.0 version, a detached initial hydrated native table is retained through the parent LView hydration segmentHeads. Native HTML and Rivinia controls both retain one initial table; client-rendered controls retain none. The separate 2,001-cycle controls retain no retired table after application destruction. The latest probe retained the hydrated table even without Playwright tracing. The supplied compressed heap snapshot SHA-256 is `b86e396d0a384aa7a72a2a16aa1de9dd78fa63342707116117550932346bfed5`.

Disposition: the owner requested parking this specific upstream limitation and continuing. Preserve the strict regression and the existing explicit skip; do not disable hydration or change runtime behavior to hide the finding. This does not pass the original strict retention assertion or exempt other leaks, all hydration scenarios or all of G10/G13. Re-evaluate when Angular changes and re-run native/Rivinia controls before removing the exception. The GitHub issue's current resolution state was not independently established.

## Preauthorization acceptance snapshot (superseded)

The preauthorization checklist has been replaced with the concise human checklist for stable readiness at [this link](phase1-owner-acceptance-checklist-2026-12-04.md).

- Core: cross-consumer coverage and applicable independent sign-off.
- Env: review scoped formatter prerequisite, supported-platform/interactive CLI coverage and explicit unsupported scope.
- HTTP, i18n, Theme: reconcile requirement-level evidence and applicable remaining resource, consumer integration, adapters and manual accessibility cases against their existing specifications.
- Select: manual assistive technology, device and input-method evidence, remaining integration and owner contract review.
- Table: original Batch 01 performance comparison or explicit acceptance of the current measured baseline; manual assistive technology, remaining integrations and actual framework cascade.
- Toast and Modal: manual assistive technology, remaining cascade and integration cases, Modal retained-heap and scoped motion coverage; Menu-dependent cases remain future integration dependencies unless explicitly adjudicated.
- Datepicker: final real-consumer artifact installation/build, hydration/resource lifecycle, manual accessibility and outstanding applicable feature/integration cases.

At the preauthorization checkpoint, the then-current evidence did not support `READY_FOR_DEPLOY`. The owner later authorized an alpha-specific policy and ten-package inventory; see the final disposition below. Menu and Forms remain outside the approved release set.

## Evidence fingerprints

- Closure results: `ca1d5b5a38d88fe43046ba55e7525e99f632a3ce00dddc180a349a052fa5e2e5`.
- Core audit log: `be09fffffacdf34b07da95797b82d3731186f8b90ec7d47315496315ba4a7aee`.
- Env source receipt: `cdf25d7dd9b49c567f8c5b33d87cd0f6410316c8cb8f93ab92cf7e56ff1bdef7`.


## Final alpha preparation — 2026-12-04

The owner authorized the `2.0.0-alpha.2` scope: correct confirmed Core R04 and
other supported-scope defects, complete required approved contracts, reuse
valid evidence, and defer the listed platform, physical-device, manual AT and
optional acceptance work. The alpha policy explicitly distinguishes this
checkpoint from stable production readiness.

Final package preparation passed: all ten libraries built at the approved
version; the unified preflight validated source and built metadata, internal
and peer dependencies, entry points, exports, README/license/changelog assets,
packed package contents and npm dry-runs using the existing `next` prerelease
channel. The target version is absent from the registry. Existing `latest`
remains `1.0.4` and `next` remains `2.0.0-alpha.1` for the nine existing
packages; Core is not previously published. No publication was performed.
See [alpha readiness](readiness.md), [acceptance policy](alpha-acceptance-policy.md),
and [release notes](2.0.0-alpha.2.md).

Core's approved R04 regression fix and geometry/overlay changes passed 61
targeted tests. Select's final diagnostic browser subset passed 12/12;
Datepicker popup resource cleanup passed 1/1 after ten repeated sessions.
Previously successful library and cross-browser evidence is reused as detailed
above; no full verification campaign was repeated. Table's accepted headless
metrics and virtualized scrolling evidence are recorded in
[`../quality/baselines-alpha-2.md`](../quality/baselines-alpha-2.md), with raw
35-sample data in [`../quality/results/table-headless-alpha-2-2026-12-04.json`](../quality/results/table-headless-alpha-2-2026-12-04.json).

Local release-preparation commits are now owner-authorized. No push, tag, or
publication has occurred. Actual unified publishing still requires final owner
approval; the current npmjs identity and organization ownership align, while
trusted-publisher configuration remains unverified because npm returned HTTP
403 for read-only trust inspection. See the exact review and required action in
[the publication review](alpha-2-publication-review.md).


### Packed consumer bundle measurements

After the unified package preflight, the repeatable consumer measurement built
the empty optimized Angular shell and each representative packed package entry
from the exact SHA-256-verified `2.0.0-alpha.2` tarball. All ten candidate
builds passed. Raw, gzip and Brotli initial/lazy JavaScript/CSS totals, per-file
asset sizes, package artifact hashes, entry selection, source head and toolchain
are recorded in
[`../quality/results/consumer-bundles-alpha-2-2026-12-04.json`](../quality/results/consumer-bundles-alpha-2-2026-12-04.json),
with the summarized per-library deltas in
[`../quality/baselines-alpha-2.md`](../quality/baselines-alpha-2.md). The result
uses one representative entry per library; it does not claim every secondary
entry or full-route bundle cost. The measurement harness is
[`tooling/quality/measure-alpha-consumer-baselines.mjs`](../../tooling/quality/measure-alpha-consumer-baselines.mjs).
