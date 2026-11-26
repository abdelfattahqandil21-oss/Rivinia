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
- H04 query registry source is prepared; its strict Build and behavioral acceptance remain to be recorded separately.
- Validate all historical test migrations and final dependency graph; no release sign-off.

No commit, push, version bump or publication is authorized by this audit.


## H04 source delivery and outstanding verification

Implementation baseline: ac5ead2. The earlier H02/H03 evidence above remains historical. H04 uses the existing public operation engine, one operation per entry, not per observer. Private typed entries are indexed by authenticated definition identity and canonical snapshot; observer actions are severed on release. Fetch reserves generation and capacity before invoking the loader. Invalidation, refresh, final release, clear and dispose invalidate old generations. Inactive success alone is eligible for opted-in retention, timer collection and release-order eviction. There are no automatic requests or reactive effects.

Public query exports: defineRiviniaQuery, createRiviniaQueryRegistry; QueryKeyPart, QueryKey, QueryRetentionOptions, QueryDefinitionOptions, RiviniaQueryDefinition, QueryState, QueryFetchDecision, RiviniaQueryHandle, QueryRegistryOptions, RiviniaQueryRegistry. Query depends on the public operation entry and native Angular APIs; other entries must not import query. No dependencies added. Tests prepared: query-key.spec.ts and query-registry.spec.ts, including type contracts, isolation, cancellation, generation races, bounds, retention, owner destruction and server rejection. Their actual execution, memory retaining paths, real SSR, package consumer verification and incremental bundle sizes remain deferred to Test. Validate every case against the acceptance matrix; this audit is not evidence of execution. H04 Build output must be recorded after local verification, not presumed from this delivery.

## H05 build completion evidence

H04A observed evidence: strict TypeScript, targeted ESLint, production build (2.301 seconds), package checker, workspace static gate, and Git diff checks passed. H04 was explicitly admitted using the approval flag. H04A did not run behavioral acceptance.

H05: strict test TypeScript compilation, targeted ESLint, production Angular library build, package checker, workspace static verification and Git diff checks passed. Four additional regression cases were prepared for invalidation teardown reentry, capacity preservation, clearing retained identity data, and inactive retention timer disposal. These cases were compiled, not executed.

Package artifacts (bytes, independently compressed):

| Entry | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| `.` | 1763 | 811 | 687 |
| `./operation` | 10228 | 3034 | 2666 |
| `./reactive` | 6408 | 1983 | 1726 |
| `./tracking` | 4623 | 1582 | 1390 |
| `./query` | 11948 | 3273 | 2881 |
| `./events` | 467 | 275 | 227 |

Public entry graph: root has no Angular or RxJS imports; operation uses Angular core and RxJS; events uses native HTTP, Angular core and RxJS; reactive uses Angular core/common and RxJS with operation type contracts; tracking uses native HTTP, Angular core and RxJS; query uses Angular core/common and the public operation engine. No other entry imports query. See the package checker for exact export allowlists. The 34 historical case classifications remain in [historical-regression-mapping.md](historical-regression-mapping.md); a mapped case is not a verified case.

Remaining gates: independent source review of final snapshot, case-by-case acceptance mapping and any missing cases, actual unit/behavioral and Angular HTTP test execution, real browser transport/progress/cancellation, SSR and hydration, Signal Forms consumer, packed independent consumer, incremental bundle sizes, memory retaining paths, and cross-library integration. No readiness or release approval is asserted. The current evidence supports Build only, not VERIFIED or READY_FOR_DEPLOY.


## H05A final build evidence

Status: IMPLEMENTED / TEST_PREPARED.

- Disposal reentrancy correction implemented.
- Additional disposal-hook regression prepared.
- Strict TypeScript compilation: PASS.
- Targeted ESLint: PASS.
- Angular production build: PASS (2.315 seconds).
- Package artifact verification: PASS.
- Workspace static verification: PASS.
- Governance: 140 Markdown documents and 212 requirement IDs.
- Git diff safety: PASS.

Final generated artifact sizes in bytes:

| Entry | Raw | Gzip | Brotli |
| --- | ---: | ---: | ---: |
| Root | 1763 | 811 | 687 |
| Operation | 10240 | 3037 | 2652 |
| Reactive | 6408 | 1983 | 1726 |
| Tracking | 4623 | 1582 | 1390 |
| Query | 11948 | 3273 | 2881 |
| Events | 467 | 275 | 227 |
| Total | 35449 | 10961 | 9563 |

Build implementation is complete.
Behavioral acceptance and ecosystem verification remain pending.

These sizes are independently compressed entry-point artifacts,
not incremental consumer bundle measurements.

No VERIFIED or READY_FOR_DEPLOY status is asserted.
No deployment or publication is authorized.
