# HTTP H02 — Implementation contract and naming manifest

Status: owner-review candidate; installation and explicit agent instruction constitute approval of H02/H03 only. Target 2.0.0-alpha.2. Baseline f63a8f5 on v2/rebuild. This contract refines [architecture-design.md](architecture-design.md); do not silently change its semantics. H04 is subject to [shared-query-contract.md](shared-query-contract.md) and a separate owner approval. Existing requirement identifiers remain authoritative. No new requirements IDs are needed for this refinement.

## Scope and boundaries

Native Angular 22.3 HttpClient owns transport, QUERY, request options, events, native errors, interceptors, backend and SSR transfer cache. Consumer owns request and response shapes, parser, auth, retries, error interpretation, business transactions, notifications, and scheduling policy. No RiviniaHttp facade, duplicated Angular overloads, provider installing HttpClient, schematic, automatic cache, resource wrapper, retry/auth engine, general store, or Core migration. A single operation engine serves manual reads and writes. Observable-native; no implicit Promise conversion of sources. No promise of rollback or backend idempotency. No network I/O, signals, timers, or subscriptions on importing any entry point. No automatic request at operation construction. A11y/i18n UI not applicable; do not add UI or localized business messages.

## Package and files (exact authored paths)

- `projects/http/package.json`: name @rivinia/http; version 2.0.0-alpha.2; sideEffects false; dependencies tslib ^2.8.1; peerDependencies @angular/core ^22.3.0, @angular/common ^22.3.0, rxjs ^7.8.0. No new dependencies, no lockfile churn. Native `@angular/build:library` with outputPath dist/http, compilationMode partial, deleteOutputPath true, tsConfig projects/http/tsconfig.lib.json, assets projects/http/CHANGELOG.md. Match the existing sibling library configuration. Root `tsconfig.lib.json` extends workspace tsconfig, declarations, rootDir src, includes src/**/*.ts, types []; `tsconfig.json` extends lib config if builder needs it. Preserve MIT license and historical recognition. README and CHANGELOG describe unreleased candidate.
- `src/public-api.ts`: only `joinUrl`, `resolveRiviniaApiUrl` (both pure functions; no Angular/RxJS runtime import).
- `src/url/join-url.ts`: `joinUrl(baseUrl: string, endpoint: string): string`. Preserve historical HTTP(S) absolute passthrough, repeated boundary slash collapse, empty endpoint returns trimmed base, suffix query string unchanged. Not a parser, no auth safety promise. Native URL/HttpParams for other cases.
- `src/url/resolve-api-url.ts`: `resolveRiviniaApiUrl(base: string, endpoint: string): string`. Internal `isSafePath`, `isSafeHost` functions, `PATH_SEGMENT_PATTERN`, `BASE_URL_PATTERN` constants. Strict base absolute HTTP(S), host, optional valid port, canonical host spelling (case-insensitive DNS, normalized IPv6 allowed, reject ambiguous numeric IPv4, trailing dot), no userinfo/query/fragment. Validate raw input before URL normalization. Printable ASCII only, path segments [A-Za-z0-9._~-]+ excluding exact dot and dot-dot; optional single boundary slash, reject double slash, percent, backslash, colon, spaces/control, encoded paths, scheme-relative input. Empty and `/` endpoint resolve to base directory with trailing slash. Reject unsafe input with Error containing constant diagnostic text, not input. Native URL origin equality plus normalized base-directory prefix containment. This deliberately restrictive helper does not prevent SSRF, redirect changes, DNS rebinding or proxy decoding; trusted base URL required. No auth or origin headers.
- `src/operation/public-api.ts`: export exact runtime factory and types below, no internal exports. `src/operation/operation.types.ts`: public shapes. `src/operation/operation-execution.ts`: internal `ExecutionRecord`, `createExecutionRecord`. `src/operation/operation-scheduler.ts`: internal `OperationLimits`, `resolveOperationLimits`, `validateBoundedInteger`. `src/operation/create-operation.ts`: public factory; private closure-owned scheduler and state. No state.ts split until demonstrated need.
- `src/events/public-api.ts`: `selectRiviniaHttpResponse`, type `HttpResponseSelectionOptions`. `src/events/select-http-response.ts`: implementation and callback type. Depends on Angular/common and RxJS; no dependency on operation. H03/H04 files specified separately.
- `tooling/http/check-package.mjs`: exact package/export/entry-point verification; `unit-tests/http/tsconfig.json`: extends workspace, types node, noEmit, includes **/*.ts. `unit-tests/http/url.spec.ts`, `operation.spec.ts`, `events.spec.ts`, `native-interoperability.spec.ts`, `public-contracts.spec.ts`.

No generic utils.ts, helpers.ts, public internal aliases, barrel wildcard exports or deep imports across secondary entry points. Private helper names below are approved; additional purely local implementation identifiers may be descriptive, never a new public contract. Types are PascalCase without unnecessary Rivinia prefix; public runtime class names use Rivinia prefix. Use descriptive generic names in implementation. No any, non-null assertions, ts-ignore, weakened compiler settings, private Angular/RxJS imports, or deprecated Subscriber construction. Use installed declarations rather than online assumptions.

## Public operation contract (exact)

```ts
import type { Injector, Signal } from '@angular/core';
import type { Observable } from 'rxjs';

export type OperationConcurrency = 'switch' | 'merge' | 'concat' | 'exhaust';
export type OperationCancellationReason = 'cancelled' | 'superseded' | 'reset' | 'destroyed';
export type OperationResult<T> =
  | { readonly status: 'success'; readonly data: T }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'cancelled'; readonly reason: OperationCancellationReason }
  | { readonly status: 'ignored' | 'overflow' | 'timed-out' | 'disposed' };
export type OperationExecutionState<T> = { readonly status: 'queued' | 'running' } | OperationResult<T>;
export interface OperationExecution<T> {
  readonly id: number;
  readonly state: Signal<OperationExecutionState<T>>;
  readonly result: Promise<OperationResult<T>>;
  cancel(): void;
}
export interface OperationSummary<T> {
  readonly id: number;
  readonly state: OperationExecutionState<T>;
}
export interface OperationDisplayData<T> {
  readonly id: number;
  readonly data: T;
  readonly previous: boolean;
}
interface OperationBaseOptions<I, T> {
  readonly execute: (input: I) => Observable<T>;
  readonly injector?: Injector;
  readonly timeoutMs?: number;
  readonly retainPreviousData?: boolean;
}
export type OperationOptions<I, T> = OperationBaseOptions<I, T> & (
  | { readonly concurrency: 'switch' | 'exhaust'; readonly maxConcurrency?: never; readonly maxQueued?: never }
  | { readonly concurrency: 'concat'; readonly maxConcurrency?: never; readonly maxQueued?: number }
  | { readonly concurrency: 'merge'; readonly maxConcurrency?: number; readonly maxQueued?: number }
);
export interface RiviniaOperation<I, T> {
  readonly summary: Signal<OperationSummary<T> | undefined>;
  readonly displayData: Signal<OperationDisplayData<T> | undefined>;
  readonly hasData: Signal<boolean>;
  readonly pendingCount: Signal<number>;
  readonly queuedCount: Signal<number>;
  readonly isPending: Signal<boolean>;
  readonly active: Signal<readonly OperationExecution<T>[]>;
  readonly disposed: Signal<boolean>;
  start(input: I): OperationExecution<T>;
  execute(input: I): Promise<OperationResult<T>>;
  cancelAll(): void;
  reset(): void;
  onDispose(callback: () => void): () => void;
  dispose(): void;
}
export declare function createRiviniaOperation<I, T>(options: OperationOptions<I, T>): RiviniaOperation<I, T>;
```

`onDispose` is the deliberate lifecycle extension added by this refinement, needed for immediate reactive cleanup without a cross-entry-point private import. Callback once, synchronous on disposal after marking terminal and publishing disposed=true and before cancelling work; unsubscribe function idempotent. After already disposed, callback runs immediately once and returns no-op. Unregister removes closure; snapshot callbacks at disposal, skip unregistered callbacks, no callback may revive work; catch/report callback exceptions, do not strand cleanup. User callbacks own their captured values; no background listener other than explicit registration.

### Admission and lifecycle

Input and result infer from factory. No factory execution or subscription before running slot reserved. Construction requires injection context or explicit Injector. Validate all config before acquiring resources; explicit invalid values (including null passed from JS) rejected, not defaulted. DestroyRef owns lifetime; already-destroyed owner returns disposed operation if obtainable, or native injector throws before acquisition. `execute(input)` exactly `start(input).result`, each call gets new monotonic per-owner ID including ignored/overflow/disposed. No ID reuse; if safe integer exhausted, throw RangeError before allocating (not a realistic capacity, still explicit). Inputs by reference until factory invocation, no cloning; immutable input snapshot required for queued data. No public reload. Source must be Observable; factory invoked once per started execution. No implicit injection context at execution, consumer captures dependencies on construction. Both factory and subscription, user callback, and teardown run untracked. Native errors preserve identity. First emission settles success and synchronously unsubscribes; falsy/undefined valid. Empty completion is `Error('Operation completed without a final value.')`. Synchronous factory exception is raw error. Nonterminating work requires cancel or deadline. Public promise never rejects for operational errors. Cancelled server work may still commit.

| Mode | Active | Queue | Admission |
| --- | --- | --- | --- |
| switch | 1 | 0 | reserve newest, supersede prior |
| exhaust | 1 | 0 | ignore newest while busy |
| concat | 1 | default 64 | FIFO |
| merge | default 4 | default 64 | FIFO when slots full |

Only merge accepts maxConcurrency (integer 1..64). Only merge/concat accept maxQueued (integer 0..1024). timeoutMs optional 1..2147483647 ms; starts on running-slot reservation; deadline only when event loop can execute; queue waiting excluded. No retry. Overflow rejects newest. Do not use RxJS concatMap unbounded buffer as owner queue. `cancelAll` cancels snapshot of existing admitted executions only, not reentrant new work. `reset` cancels active/queued, clears summary/display; rejects reentrant submissions with reset cancellation while resetting. `dispose` marks terminal immediately, invokes disposal hooks once, cancels all with destroyed reason, clears references and summary, unregisters DestroyRef; future start settles disposed. Idempotent. Queued cancellation never invokes factory.

### Private engine contract

`ExecutionRecord<I,T>` owns handle, private writable state, captured input wrapper, settle callback, cancellation callback, subscription, stop notifier, timer, terminal/started flags. After terminal, clear input, callbacks, subscription, timer and owner references; handle keeps only state, id, result, inert cancel. `OwnerState<T>` (private) stores atomic summary, display, running count, queued count, active handle array and disposed. Public signals are computed/read-only projections. `OperationLimits` is normalized immutable configuration. Use constants `DEFAULT_MERGE_CONCURRENCY`, `DEFAULT_QUEUE_CAPACITY`, `MAX_CONCURRENCY`, `MAX_QUEUE_CAPACITY`, `MAX_TIMER_DELAY`.

Approved closure function names/responsibilities: `publish` (one aggregate snapshot), `transaction` (serialize mutation and postpone draining), `reserve` (reserve running slot/timer), `begin` (start factory and source), `finish` (terminal arbitration), `promoteQueued` (FIFO reservation), `drain` (iterative, no recursive invocation), `cancelOwned` (snapshot cancellation), `reportTeardown` and `flushReports` (bounded sanitized Angular ErrorHandler diagnostic outside mutation), `start`, `cancelAll`, `reset`, `dispose`, `onDispose`. Implement private queue/set and transition guards; identity/state ownership updated before calling user code or unsubscribing. A switch must mark prior handle terminal before any user teardown can start/reenter newer work; new reservation must not be overwritten by reentrant callbacks. No source begins inside nested transaction; drain after transition. Avoid transient contradictory counts observable inside callbacks. Finish releases ownership, publishes final state, settles once, cancels timer, stops source; cleanup exception cannot strand later work or promise. A synchronous notifier installed before subscription via public `takeUntil` or equivalent public operator is required so first emission/cancel during subscribe closes actual upstream, including cooperative synchronous sources; do not just drop late next. Test native RxJS exception behavior; RxJS-reported host errors outside engine control documented, not silently overridden. ErrorHandler receives sanitized constant Error, not arbitrary response/credential payload; protect against ErrorHandler reentry/throws and recursive report storms. No unconditional console. Never mutate global RxJS config.

Summary = latest accepted submission, not latest completion. Ignored/overflow/disposed do not replace it. Older parallel result never overwrites newer summary. `active` running then FIFO queued, only nonterminal. `isPending` iff pending+queued>0. `hasData` iff displayData exists, even data undefined. On new accepted submission clear display unless retainPreviousData=true and prior successful display available; preserve at most one prior value/id with previous=true. Only latest accepted success updates display previous=false; latest error/cancel/timeout clears it. Reset/dispose clears display and summary. Finished handles otherwise retained only by caller. Do not retain arbitrary input history or count as byte bound; payload size is consumer responsibility.

## Event adapter

```ts
export interface HttpResponseSelectionOptions<T> {
  readonly onEvent?: (event: HttpEvent<T>) => void;
}
export declare function selectRiviniaHttpResponse<T>(options?: HttpResponseSelectionOptions<T>): OperatorFunction<HttpEvent<T>, HttpResponse<T>>;
```

Use native HttpResponse instance narrowing, public RxJS tap/filter/take(1) or equivalent; callback gets each actual event once including final response, synchronous and untracked. Preserve event and response identity. One subscription; progress is not success; after first final response unsubscribe immediately, no later notifications. Callback throw errors downstream; callback-triggered cancellation prevents response publication. Empty source/only progress completes empty; operation then reports protocol error. No fabricated progress, percent, upload guarantee or multiple-response support. Full event streaming remains native Angular; users must not submit raw event stream to first-value operation. No automatic interception of native responses.

## H02 exit

Production build all admitted entry points; strict tsc test declarations; artifact/export checks; lint and static governance. Prepare acceptance files from [implementation-acceptance.md](implementation-acceptance.md). No final behavioral claims; no runtime acceptance campaign until Test. Do not commit/push; report actual changed files and checks.
