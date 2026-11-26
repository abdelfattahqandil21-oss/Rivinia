# Performance and Resource Efficiency

Convention: CV-12

## CV-PERF-001: Native primitives

Prefer native browser APIs, pure algorithms,
and Angular primitives before adding infrastructure.

Optimize demonstrated costs rather than
inventing speculative optimization layers.

## CV-PERF-002: Runtime work

Avoid redundant observers, listeners, computations,
timers, subscriptions, and unnecessary DOM.

Shared resources require compatible ownership
and deterministic cleanup.

## CV-PERF-003: Bundle isolation

Unused optional features must not contribute
unnecessary runtime implementation to consumer bundles.

Conditional rendering is not proof of chunk isolation.

Entry points are not proof of lazy loading.

## CV-PERF-004: Measurement

Measure production consumer artifacts.

Record raw, gzip, and Brotli sizes separately.

Compare equivalent consumer baselines and
inspect actual emitted chunks and module ownership.

Do not invent size budgets before collecting
representative baselines.

## CV-PERF-005: Scalability

Use appropriate collection algorithms and
virtualization where justified by actual requirements.

Preserve keyboard accessibility and stable identities
when rendering only part of a collection.

## CV-PERF-006: Platform safety

All applicable package entry points must be
safe to import in server environments.

Guard browser-only behavior and verify hydration.

Enforcement: packed consumer builds, bundle analysis,
browser profiling, stress and cleanup tests.
