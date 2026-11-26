# HTTP H03 — Explicit reactive bindings and activity

Status: H03 owner-review candidate. Refines [architecture-design.md](architecture-design.md) and [implementation-contract.md](implementation-contract.md). H02 must pass Build gates first. No additional dependencies. No hidden effects, stores, cache or requests. Separate entry points; import public contracts across entry points, not deep internals.

## Reactive binding — exact files and exports

`projects/http/src/reactive/public-api.ts`: export `connectRiviniaOperation`, types `OperationBinding`, `OperationBindingState`, `OperationBindingOptions`, `SignalOperationBindingOptions`, `ObservableOperationBindingOptions`.
`operation-binding.types.ts`: public types. `connect-operation.ts`: factory. `binding-lifecycle.ts`: private `BindingResources` and `createBindingResources` only if cohesive; keep ownership in factory. `unit-tests/http/reactive.spec.ts`.

```ts
export type OperationBindingState =
  | { readonly status: 'connected' | 'completed' | 'disconnected' }
  | { readonly status: 'error'; readonly error: unknown };
export interface OperationBindingOptions<I> {
  readonly injector?: Injector;
  readonly debounceMs?: number;
  readonly equal?: (previous: I, next: I) => boolean;
}
export interface SignalOperationBindingOptions<I> extends OperationBindingOptions<I> {
  readonly initial?: boolean;
}
export interface ObservableOperationBindingOptions<I> extends OperationBindingOptions<I> {
  readonly initial?: never;
}
export interface OperationBinding {
  readonly state: Signal<OperationBindingState>;
  disconnect(): void;
}
export declare function connectRiviniaOperation<I, T>(operation: RiviniaOperation<I, T>, source: Signal<NoInfer<I>>, options?: SignalOperationBindingOptions<NoInfer<I>>): OperationBinding;
export declare function connectRiviniaOperation<I, T>(operation: RiviniaOperation<I, T>, source: Observable<NoInfer<I>>, options?: ObservableOperationBindingOptions<NoInfer<I>>): OperationBinding;
```

Signal, Observable, Injector and RiviniaOperation imported as types. Runtime source discrimination `isSignal`; validate config, source, binding/operation owner before acquisition. Require injection context or explicit Injector. Reject server binding in alpha.2 (isPlatformBrowser), no SSR override; native Angular resources/manual scoped operations remain available. Reject disposed operation, destroyed owner, duplicate live binding and irrelevant initial option. Default debounce 0, max 2147483647 integer, no additional equality comparator. Signal initial=false skips first *effect sample*, not every first user write; changes before first scheduled effect can coalesce into that sample. initial=true admits first sample. Observable consumes every real source emission including synchronous first; no skip. Equality compares last observed distinct sample (including skipped initial signal sample); comparator throw -> binding error. Timer restarts only on accepted distinct sample; no timer when zero. On finite observable completion flush pending debounced sample once, stop source, state completed; already admitted handles continue. Disconnect remains available until all owned handles finish; new binding allowed once completed and owned handles settled. On source/comparator error stop source/timer, cancel only binding-owned work, retain binding error, free slot. Inner operation error does not terminate binding. On explicit disconnect stop inputs, cancel only owned handles, state disconnected (preserve terminal error if already error). On either operation or binding injector disposal disconnect synchronously; cleanup idempotent. Never cancel unrelated manual work, except the caller-chosen shared operation strategy itself may supersede/ignore any submission regardless of provenance. Explicitly document this distinction.

Private `connectedOperations` WeakSet (identity only, no user data), `ownedExecutions` Set, generation guard, source subscription/effect ref, timer, previous/pending value wrapper to distinguish undefined, unregister callbacks. `acceptValue`, `scheduleValue`, `submitValue`, `completeSource`, `failBinding`, `disconnect`, `releaseBinding` private names. Add operation ownership hook via H02 public onDispose, not effect polling. Reserve binding identity before starting effect/subscription; on any partial failure release it. Use public RxJS takeUntil notifier if cancellation during synchronous source subscription; never construct Subscriber. Source effect reads supplied Signal exactly once per sample; all comparator, scheduling, factory and subscription work outside tracking via untracked. No `runInInjectionContext` around consumer factory. Use explicit Injector with Angular effect; manually destroy effect or rely on explicit unregister once; no duplicate cleanup. Promise cleanup of owned handles must handle immediate reentrant disconnect/dispose while `operation.start` is executing: recheck generation after start returns, cancel returned handle if still active and binding closed; no later publications. Remove finished handles via settlement, release retained values/closures on final cleanup. Avoid unbounded accumulation of immediately settled handles: add only if returned state queued/running; remove terminal handles on subsequent admissions and settlement; bounded by operation active capacity. No observable source event loop guard pretending to guarantee app feedback safety; explicit consumer feedback cycles remain consumer-owned. Test Angular effect scheduling with actual Angular TestBed, not a hand-rolled signal stub.

## Activity aggregate and optional native interception

Files: `projects/http/src/tracking/public-api.ts`, `activity.types.ts`, `create-activity.ts`, `http-activity.ts`, `http-tracking.tokens.ts`, `provide-http-tracking.ts`, `http-tracking.interceptor.ts`. Tests `unit-tests/http/activity.spec.ts`, `tracking-interceptor.spec.ts`.

```ts
export interface ActivitySource {
  readonly pendingCount: Signal<number>;
  readonly queuedCount: Signal<number>;
}
export interface RiviniaActivity extends ActivitySource {
  readonly isPending: Signal<boolean>;
}
export declare function createRiviniaActivity(sources: readonly ActivitySource[]): RiviniaActivity;
export interface HttpTrackingOptions {
  readonly groups?: readonly string[];
}
export declare const RIVINIA_SKIP_HTTP_TRACKING: HttpContextToken<boolean>;
export declare const RIVINIA_HTTP_TRACKING_GROUP: HttpContextToken<string>;
export declare class RiviniaHttpActivity implements RiviniaActivity {
  readonly pendingCount: Signal<number>;
  readonly queuedCount: Signal<number>;
  readonly isPending: Signal<boolean>;
  group(name: string): Signal<number>;
}
export declare function provideRiviniaHttpTracking(options?: HttpTrackingOptions): EnvironmentProviders;
export declare const riviniaHttpTrackingInterceptor: HttpInterceptorFn;
```

Class is `@Injectable()` without providedIn, with no-argument constructor that injects the internal options and DestroyRef. This is DI plumbing, not a supported manual construction path; inject the class through the approved provider. Do not add static public factories. No public mutation methods. Cross-file internal `beginHttpActivity(activity, group): () => void` in http-activity.ts uses module-private WeakMap of instance -> begin callback; not exported by barrel. This is a private module contract, not a global registry of live requests. `http-tracking.tokens.ts` contains internal `RIVINIA_HTTP_TRACKING_OPTIONS` InjectionToken; public only skip/group. Use explicit Angular provider for service, no providedIn root, no provider initializer, no automatic interceptor registration. Provider snapshot validates options immediately; each injected service owns its own bounded counts, DestroyRef. Unknown/invalid group on a request maps to default without storing input; `group(name)` rejects unconfigured group. Allowed names `[a-z][a-z0-9-]{0,31}`, maximum 31 custom names plus default, unique, no `default` duplicate. `queuedCount` constant zero. `groups` immutable snapshot. No dynamic group maps of arbitrary request data. Counts increment/decrement only; no retained request, URL, headers, bodies, responses, error objects, timers, console logging. `createRiviniaActivity` snapshots explicit source list, rejects duplicate reference, computed exact sum, no effect/subscription; owner of source controls its lifecycle. No double-counting policy inference; document not to aggregate an operation with its own tracked request unless intended.

Interceptor captures injected activity (optional: if absent pass native next unchanged) and context values within injection context. `skip` bypasses tracking. For tracked paths use nested `defer` + `finalize` pattern: at subscription begin count, inner `defer(() => next(request))` converts synchronous throws to error, finalize release on completion/error/unsubscribe. Each actual subscription exactly one increment/release, no early increment when Observable not subscribed; no subscription by interceptor itself. Captured release idempotent, scoped generation invalidation on activity disposal so old requests cannot decrement new counts. Disposal clears counts and releases registry-owned references, does not abort external Angular subscriptions. Document retry placement (upstream retry may resubscribe tracking per attempt; downstream retry stays within one tracked subscription), native interceptor pipeline ordering and lazy provider scopes. No automatic transfer-state changes. Independent request injectors in SSR; no process-global counters. Keep Angular HttpContext defaults false/default. Existing app explicitly uses `provideHttpClient(withInterceptors([riviniaHttpTrackingInterceptor]))` where appropriate; Rivinia provider registers only activity. Native APIs remain untouched.

## H03 exit

Build H02/H03 entries with Angular native builder, verify root does not import other entries. Reactive imports operation types only; tracking independent of operation runtime. Test type compile and static gates. Prepare actual behavioral specs for each lifecycle contract and native Angular interceptor integration; do not run full unified Test yet. No automatic commit. Record caveats in build-audit.md.
