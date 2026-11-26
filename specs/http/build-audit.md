# HTTP H02/H03 — Build audit

Target: 2.0.0-alpha.2. Implementation baseline 3e9f6d2dbe33288edd02a0e316b9983703d15c13. This audit records source inspection and prepared evidence, not runtime acceptance. H04 remains gated.

## Source review

The recovered implementation includes root URL utilities, operation, events, reactive and tracking entries. No shared query, facade, installer, automatic cache or other Rivinia runtime dependency is present. The operation scheduler reserves identity before teardown, separates admitted/queued work, and uses a synchronous takeUntil notifier. Reactive ownership has explicit source, owner hooks and a generation guard; the recovery correction guards reentrant comparator observations. The strict URL parser uses the native URL constructor and constant diagnostics. Package checker resolves declaration paths using fileURLToPath.

## Public entry inventory

- Root: joinUrl, resolveRiviniaApiUrl.
- Operation: createRiviniaOperation; OperationConcurrency, OperationCancellationReason, OperationResult, OperationExecutionState, OperationExecution, OperationSummary, OperationDisplayData, OperationOptions, RiviniaOperation.
- Events: selectRiviniaHttpResponse; HttpResponseSelectionOptions.
- Reactive: connectRiviniaOperation; OperationBinding, OperationBindingState, OperationBindingOptions, SignalOperationBindingOptions, ObservableOperationBindingOptions.
- Tracking: createRiviniaActivity, RiviniaHttpActivity, provideRiviniaHttpTracking, riviniaHttpTrackingInterceptor, RIVINIA_HTTP_TRACKING_GROUP, RIVINIA_SKIP_HTTP_TRACKING; ActivitySource, RiviniaActivity, HttpTrackingOptions.

## Prepared verification

Eight test files cover URL, operation, native HTTP event selection, native interoperability, public contracts, reactive binding, aggregate activity, and tracking interception. See [implementation-acceptance.md](implementation-acceptance.md) and [historical-regression-mapping.md](historical-regression-mapping.md). Historical named cases are mapped; mapping is not proof of execution. Remaining case-level gaps and actual test harness setup must be reviewed in Test. Add explicit tests of reentrant comparator ordering, including debounce. No new requirement IDs.

## Build evidence

Recovery input: local strict test TypeScript compilation and diff checks passed before the recovery patch. Re-run strict compilation, Angular production library build, artifact checker and workspace static gate after the patch. Record actual command results separately from these obligations. Do not infer final acceptance from source inspection or byte counts.

## H03A observed build evidence

Status: IMPLEMENTED / TEST_PREPARED for H02 and H03.

- Strict test TypeScript compilation: PASS.
- Angular production library build: PASS (2.281 seconds).
- Package artifact checker: PASS.
- Targeted ESLint: PASS after ten lint corrections.
- Workspace static gate: PASS.
- Governance: 140 Markdown documents, 212 unique requirement IDs.
- Governance tests: 3/3 passed.
- ESLint probes: 6/6 passed.
- Prettier: PASS.
- Theme token and adapter verification: PASS.
- Git diff checks: PASS.

Generated entry-point sizes in bytes:

| Entry | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Root | 1763 | 811 | 687 |
| Operation | 10228 | 3034 | 2666 |
| Reactive | 6408 | 1983 | 1726 |
| Tracking | 4623 | 1582 | 1390 |
| Events | 467 | 275 | 227 |

These are independently compressed package artifacts,
not incremental consumer bundle measurements.

Runtime acceptance, browser tests, SSR, packed consumer
verification and H04 remain pending.

## Open obligations

- Actual unit and native Angular behavior, including TestBed initialization, synchronous RxJS teardown and host-reported errors.
- Signal Forms, browser fetch/XHR progress/cancellation, CORS/QUERY, SSR and isolated request injectors.
- Real retained-object/heap analysis and independent packed consumer; incremental bundle size per entry.
- H04 query registry and associated requirement acceptance remain unimplemented and require approval.
- Validate all historical test migrations and final dependency graph; no release sign-off.

No commit, push, version bump or publication is authorized by this audit.
