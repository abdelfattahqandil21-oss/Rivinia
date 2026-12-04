# Rivinia Quality Engineering

This specification governs current and future Rivinia libraries. Its quality
pillars are runtime performance, consumer bundle cost and tree shaking,
accessibility, memory/resource ownership, SSR/hydration, developer experience
and type safety, customization/interoperability, RTL/internationalization,
dependency size, maintainability, and stability.

## Release levels

`READY_FOR_DEPLOY` is release-policy-specific. Alpha readiness means the
approved alpha scope passes its applicable automated requirements and has
explicitly documented deferrals. It does not mean stable production
readiness. Stable readiness additionally requires complete supported-platform,
physical-device and assistive-technology acceptance, sustained regression
baselines, and closure of every mandatory stable requirement. Optional work is
not a blocker unless it is admitted into the release contract.

## Measurement rules

- Use the same pinned Node, package manager, Angular/compiler/browser versions,
  build mode, machine class, fixture data, locale, and feature set for a
  before/after comparison. Record source revision and command.
- Measure a representative production consumer. Report initial and lazy
  JavaScript/CSS bytes as raw, gzip, and Brotli. Compare an empty Angular shell
  with the same shell importing one public entry and exercising that entry.
  For peer-dependency sharing, also record the shared Core baseline and the
  incremental cost when another Rivinia package is added.
- Tarball, FESM, declaration, and source-map sizes are useful diagnostics, but
  are never substitutes for consumer bundle contribution. Record whether the
  result is an isolated entry, a multi-package route, or a whole application.
- For runtime work, separate data processing, Angular rendering, layout,
  browser interaction, and resource cleanup. Use at least 30 warm samples for
  a percentile claim; report cold render separately. Preserve raw samples,
  median, p95, and MAD. Do not infer an absolute budget from a single run.
- For memory work, record create/destroy cycles, live and retired node counts,
  event/listener/observer/resource counts, and controlled post-GC heap where
  available. Heap deltas are noisy; zero retained nodes does not prove zero
  retaining paths. Preserve strict regressions and approved narrow exceptions.
- SSR/hydration checks must exercise the packed consumer, preserve server DOM,
  detect browser-only work during server rendering, and compare independent
  requests. Document engine-specific limitations without disabling hydration.
- Accessibility automation includes semantic role/name/state checks,
  keyboard/focus tests, contrast checks, and scoped Axe. Automation supplements
  WCAG 2.2 AA review; it does not replace physical-device or assistive-
  technology testing. Record browser, OS, AT/version, and exact actions.
- Dependency checks distinguish direct runtime, peer, optional, development,
  and schematic-only dependencies. Verify an unused public entry is removed
  from the consumer build before claiming tree shaking.
- Competitor results must use equivalent supported behavior, Angular version,
  consumer app, build flags, browser, data, accessibility settings, and
  sample method. Record exact package versions and configuration. Publish raw
  results and methodology; make no superiority claim without reproducible
  evidence.

## Library baseline register

The first alpha baseline snapshot and evidence maturity are in
[baselines-alpha-2.md](baselines-alpha-2.md). Each library owns a stable set of
consumer scenarios. The alpha snapshot measures one representative packed
entry for each of the ten libraries; unmeasured secondary entries, lazy routes
and CLI-only work remain explicit quality-program backlog items, not invented
values or additional alpha release blockers.

Every library baseline must include:

1. Root/headless/UI import variants and rejected deep imports.
2. Initial and lazy consumer JS/CSS deltas in raw, gzip, and Brotli form.
3. A representative core workflow, keyboard/focus and narrow RTL interaction.
4. Lifecycle create/destroy cycles and SSR/hydration where applicable.
5. Type-check/AOT results, peer/dependency inventory, and accessibility results.
6. Repeatable commands, tool versions, raw artifacts, and known limitations.

For the alpha release consumer baselines, after package builds and the unified
preflight, build the common empty shell and representative packed-entry
variants:

```bash
node tooling/quality/measure-alpha-consumer-baselines.mjs
```

This script verifies tarball hashes, builds the common optimized Angular shell
for each package, and writes the raw report. For another controlled pair, use
the lower-level comparator directly:

```bash
node tooling/quality/consumer-bundle-delta.mjs \
  /path/to/empty/browser /path/to/package-consumer/browser
```

The report separates initial and lazy JavaScript/CSS and sums raw, gzip, and
Brotli bytes per file. To enforce a previously approved growth limit, pass
`--check --max-growth-pct=N`; the tool requires an explicit limit and does not
invent one. For recorded timing samples:

```bash
node tooling/quality/summarize-timings.mjs timing-samples.json --min-samples=30
```

The timing summarizer reports median, p95, and median absolute deviation and
rejects a percentile claim when the sample count is below the requested
minimum.

## Regression policy

Baseline changes require an equivalent workload and an explanation. A CI
failure is actionable when a verified contract breaks, a confirmed supported
scope defect appears, a package exceeds an approved budget, or a regression
exceeds measurement noise. A noisy or incomparable measurement triggers a
rerun, not a waived assertion. Avoid brittle pixel or timing checks without a
stable browser-controlled fixture.

## Fair Angular ecosystem comparison

Compare only relevant components, such as Rivinia Select against Angular
Material Select or another named Angular select package. Keep behavior, labels,
dataset, virtualization, forms integration, theme, locale, viewport, and
browser identical. Report each competitor's version, required providers and
styles, optional features disabled/enabled, measured bundle deltas, performance
samples, accessibility findings, and setup cost separately. Do not compare a
headless Rivinia import to a fully themed competitor or claim leadership from
unmatched results.

## Operating cadence

- Every release updates its library baseline and quality backlog.
- CI runs deterministic type, unit, static accessibility, and package-size
  checks on relevant changes; browser/lifecycle jobs run on release candidates
  and component/runtime changes.
- Stable releases require review of the full quality register. Alpha releases
  may carry named, owner-approved deferrals with their limits stated plainly.
- Prioritize fixes by user impact, severity, supported-scope frequency, and
  reproducibility. Optional optimization never displaces a confirmed release
  defect.
