# HTTP V2 — Operation-centric architecture (H01 researched proposal)

Status: PROPOSED exact contracts for owner review. No implementation or acceptance claim.
Target: 2.0.0-alpha.2. Current baseline: ad00f5e93020eaa81f5da87233515adff501a30a.
Historical baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78.
H01 evidence: 33 historical files, 60 current files, three Angular declaration files;
SHA-256 a5983877ddf8030c1e63378b6bced159eeb9152e7272fb923a444e8c14cf99e2.
This proposal supersedes the earlier, unexecuted H01 facade and mutation/query proposals.

## Product and evidence

Native HttpClient is the transport; native httpResource remains suitable for reactive reads.
Never duplicate HttpClient overloads or require a new client, store, interceptor or backend.
Consumer supplies an Observable factory and owns method, body, headers, context, parser,
authentication, business success, retry and notifications. HTTP QUERY and shared queries
are distinct concepts. Native Angular 22.3 QUERY, full response and event modes remain
available; upload/download capability depends on the chosen native backend.

Community problem evidence (qualitative, not a market-size claim):
[Angular Resource RFC](https://github.com/angular/angular/discussions/60121),
[NgRx issue 4980](https://github.com/ngrx/platform/issues/4980),
[NgRx issue 4755](https://github.com/ngrx/platform/issues/4755).
The design addresses explicit mutation execution, dropped-input settlement, stream error
isolation, concurrent activity, previous-data presentation and accidental reactive reads.
Existing competitors solve parts of these; no novelty or adoption claim is made.

## Package admission

- Root `@rivinia/http`: `joinUrl`, `resolveRiviniaApiUrl` and related pure types. No Angular initialization.
- `/operation`: `createRiviniaOperation` and operation/handle/result contracts.
- `/events`: `selectRiviniaHttpResponse`, an opt-in native HttpEvent adapter, independent of the operation scheduler.
- `/reactive`: `connectRiviniaOperation` and binding contracts; imports operation contracts only where practical, no second concurrency engine.
- `/tracking`: `createRiviniaActivity`, `RiviniaHttpActivity`, `provideRiviniaHttpTracking`, `riviniaHttpTrackingInterceptor`, `RIVINIA_SKIP_HTTP_TRACKING`.
- `/query`: optional shared-read registry, separately admitted after operation invariants are stable; no implicit sharing in operation. Detailed query public API requires its own design gate.

No separate mutation/request wrapper (one operation primitive covers both). No alias-only
RxJS operators: helpers must add ownership, explicit settlement or bounded scheduling.
No ng-add, automatic providers/interceptors, global client registry, endpoint DSL,
implicit retries, refresh-token engine, optimistic update engine or offline sync in this slice.
Angular peer ^22.3.0, RxJS ^7.8.0, tslib only as emitted. No mandatory Core, Env, UI,
external state-manager or other Rivinia dependency. Use native Angular library builder.
Assess future shared Core admission only with demonstrated multiple domain consumers.

## URL utilities

`joinUrl(base, endpoint)` retains historical boundary-slash composition, empty-path
behavior and absolute HTTP(S) endpoint passthrough; it is not a security validator.
Preserve query strings and document protocol-relative, fragments and ambiguous inputs
as outside the simple composition contract; use URL and HttpParams for complex cases.

`resolveRiviniaApiUrl(base, endpoint)` is deliberately more restrictive. Base is an
absolute HTTP(S) URL with a host, no credentials, query or fragment. Treat its path as a
base directory, with or without final slash. Endpoint is a relative path only (empty
or slash-delimited ASCII unreserved segments, optional single leading/trailing slash);
reject dot/dot-dot segments, empty interior segments, colon, percent, backslash,
whitespace/control characters, query/fragment and scheme-relative input. Base path also
uses this restricted segment grammar; validate raw input before URL normalization so
traversal cannot disappear. Reject ambiguous host syntax, malformed URL, non-HTTP(S),
userinfo and protocol-relative input. Resolve with URL, verify exact normalized origin
and path-segment containment, and return a normalized absolute URL. Dynamic path IDs
must satisfy the grammar; use native URL composition for broader consumer-owned cases.
Query values are passed separately via Angular HttpParams. This intentionally does not
support every valid URL. Test ports, IPv6, trailing slashes, path-prefix collisions,
encoded slash/dot, newline, backslash, credential syntax, and relative/foreign inputs.
No guarantee about redirects, interceptor rewrites, proxy decoding, DNS or authorization.
Caller owns backend authorization, credential policy, HTTPS and SSR network restrictions.
Do not attach credentials, inspect tokens or log URL query values by default.

## Operation API target

Illustrative typed API (to be compiled and verified in Build):

```ts
const save = createRiviniaOperation({
  execute: (input: BookingRequest) => http.post<BookingResponse>(url, input),
  concurrency: 'exhaust',
});
const result = await save.execute(input);
const handle = save.start(input); // separate execution, not an alias of the preceding call
```

`execute(input)` is convenience for `start(input).result`; each invocation is new work.
`start` returns a stable handle with id, readonly state signal, result Promise and cancel.
Creation requires injection context or explicit Injector; bind to its DestroyRef.
No work on construction, no implicit effect, no deduplication, no cache, no replay,
no automatic retries, no HTTP method guessing. Input and result types inferred from the
factory. Inputs are captured by reference at submission; consumers must supply immutable
snapshots for queued operations. Do not clone arbitrary inputs or payloads.

Each execution has queued/running/terminal state; terminal result is one of:
success(data), error(error: unknown), cancelled(reason: cancelled/superseded/reset/destroyed),
ignored (exhaust), overflow (capacity), timed-out (optional deadline), or disposed (submission after destruction).
Transport errors resolve the result Promise, not reject it; invalid construction options
throw synchronously before acquiring resources. Accepted work never silently disappears.
Nonterminating sources need explicit cancellation or timeout; no unconditional promise of
settlement without one. Optional `timeoutMs` is an integer in [1, 2147483647], starting
when an execution obtains a running slot, before its factory is invoked; queued time is
excluded. It is an elapsed scheduling deadline, not Angular transport timeout; JS timers
cannot interrupt synchronous blocking code. Default: no deadline. Cancel timer on every
terminal path; use the same terminal arbitration as normal completion. Cancellation is client unsubscribe,
not server rollback or distributed idempotency.

### Result protocol

Observable of one final body or HttpResponse, or consumer-transformed final value.
First next settles success (including undefined, null, false, zero and empty string);
unsubscribe immediately. Empty completion produces a distinct protocol error. Original
transport error or synchronous factory/subscribe exception is preserved. No implicit HttpEvent filtering: never pass a raw event stream to the single-value
protocol. Explicit `/events` operator `selectRiviniaHttpResponse<T>(options?)` returns an
`OperatorFunction<HttpEvent<T>, HttpResponse<T>>`. It forwards only the first final
HttpResponse to its downstream, then completes and unsubscribes; optional `onEvent` receives
each raw event including the response synchronously, under untracked, once per event,
without creating a second subscription. Callback throws become an error; cancellation
during callback must suppress later publication. Empty completion without response stays
empty (operation reports its protocol error). Native event streams with multiple final
responses remain consumer-owned; this helper deliberately chooses the first. No fabricated
progress, percentages, upload backend support or event aggregation. The caller can also
use native `observe: response` or its own RxJS pipeline. Never treat an HTTP 200 business error envelope as a library error. Use
consumer-owned validation/mapping before passing the Observable when desired.

### Scheduling and bounded ownership

Concurrency is required explicitly; there is no hidden default strategy:

| Mode | Admission | Default capacity |
| --- | --- | --- |
| switch | Supersede active execution and start latest | 1 active, 0 queued |
| exhaust | Ignore new input while active | 1 active, 0 queued |
| concat | FIFO, cancel queued by handle | 1 active, 64 queued |
| merge | FIFO pending overflow of active slots | 4 active, 64 queued |

Only merge accepts maxConcurrency; concat and merge accept maxQueued (including zero).
Positive safe integer bounds: maxConcurrency <= 64; maxQueued <= 1024. Reject invalid
or irrelevant options at construction. Overflow rejects newest, does not evict accepted
work. One factory invocation and one owned subscription per started execution. Use a
serialized transition/drain mechanism; reserve identity and update ownership before
calling user code, unsubscribe or publish. Reentrant submissions must respect policy;
no recursive queue draining or stale callbacks. Late emissions cannot revive settled
executions. Teardown must run on terminal path including synchronous completion, reset
and owner destruction. Handle cancellation is idempotent, queued cancellation never
invokes the factory. Cancel-all settles current active and queued handles; reset also
clears summary. Dispose is terminal, unregisters hooks and releases retained references.
All callbacks after disposal are inert. Teardown exceptions must not strand outcomes;
release ownership first, report to Angular ErrorHandler outside the transition, never log
payloads directly. ErrorHandler exceptions must not block cleanup or settlement. Synchronous
first emission must close the actual upstream subscriber, not just ignore later notifications.
Factory evaluation and subscription are both untracked, not just factory creation. Do not
implicitly re-enter an injection context; consumers inject dependencies when defining factories.
For queued work, capture caller-supplied immutable input snapshots, never capture hidden
reactive dependency reads. `cancelAll` snapshots only existing admitted work; `reset` clears
summary and cancels admitted work; reentrant submissions during reset/dispose are rejected
with the corresponding cancellation/disposed result and never started.

### State contract

Per-execution handle is authoritative for that execution. Aggregate owner exposes
readonly pendingCount (running), queuedCount, isPending (running or queued), and active
handles (running/queued only). Finished handles retained only by consumers, except one
latest accepted summary and at most one explicit retained prior success. Summary tracks
latest accepted submission, not latest completion; ignored/overflow do not replace it.
Older merge completions do not overwrite newer summary. Derive signals from atomic
state; count transitions and data/error must not contradict execution state. A success
with undefined has hasData=true. Default clears previous display data on new accepted
submission. `retainPreviousData:true` keeps only one previous successful result and its
execution ID for display while newer execution is queued/running; mark it previous,
never claim it belongs to new input. Clear on reset/dispose and when new result settles
(error or success). Not a cache. Do not retain history or all submitted input objects.
No implicit reload/replay of mutations; consumer explicitly executes again with input.

## Optional reactive binding

`connectRiviniaOperation(operation, source, options)` is a separate opt-in primitive;
source is a Signal or Observable of input. It starts only when explicitly connected.
One active binding per operation, reject duplicate binding. Operation may still be called
manually; both sources use the same scheduler. Signal dependency is only the supplied
input signal, read user execution factory untracked; no implicit tracking of request
state, response, loader, injector or callback signal reads. Never use a writable output
as an input internally. Signal initial execution defaults false; explicit initial:true
opts in. Observable binding consumes actual source emissions (including synchronous
emissions), no arbitrary first-event skip. Document Angular effect scheduling and signal
coalescing: not an event log. Optional distinct comparator and finite debounce duration
are explicit; default no debounce and no extra equality suppression beyond source.
Source errors close the binding and surface a separate binding error, not destroy the
operation. Inner operation error does not terminate the binding. No automatic retry.
Binding has disconnect; remove subscription/effect/timer, cancel only binding-owned
active/queued handles, never unrelated manual work. Owner disposal disconnects binding.
No auto-reactive mutations by default; document feedback risks when a caller explicitly
connects outputs to inputs. No promise that every signal write causes an execution.
SSR reactive connection disabled by default; native Angular resources remain recommended
for SSR reads. Manual operations may execute in request-scoped injection contexts.

## Sharing and cache — separate design gate

Shared query is opt-in, not a property of GET. Identical URL is not identity. Explicit
registry owner, definition object identity and supported canonical tuple key; tenant,
user, locale and authorization scope included by consumer or separate registry. No
process-global registry or persistent/browser storage. Browser-only activation in initial
shared-read slice; manual Angular transport remains usable on server. No automatic focus,
reconnect, interval refetch, mutation invalidation, or prefetch. Default no retained
completed results; separate explicit finite stale and retention policies, entry limits,
observer reference counts, invalidation generation and clear on identity boundary.
Do not confuse retaining last displayed result with shared cache. Fresh operation calls
never use the registry. Registry destroy/clear releases subscriptions, timers and values.
Exact registry API, capacity/eviction and fresh-refetch semantics are deferred to its
own contract before implementation. If not admitted for alpha.2, record as pending,
never advertise it as implemented.

## Activity and security boundaries

Aggregate activity over explicit operation owners (read-only derived counts, duplicate
owner inputs rejected). Optional native interceptor increments at subscription time and
releases once on complete, error, unsubscribe, synchronous exception. HttpContext skip
and scoped group selection; no default tracking installed, no request body, headers,
URL, credential or error logging. Document interceptor ordering with retries (logical
request vs attempts), no double-counting operation and interceptor metrics. Consumers
control UI delay, spinners and busy groups; no global loading overlay. Scope ownership
and cleanup must work in lazy injectors and independent server requests. `provideRiviniaHttpTracking`
provides the registry only; Angular app explicitly registers its interceptor via `withInterceptors`.
No URLs or request payloads retained. Context grouping is an explicit bounded label policy;
no dynamic unbounded group map; aggregate counts derived from explicit owners. A request scope
is not a user/session boundary by itself: app explicitly clears/cancels owned work on auth or
tenant changes. No security promise for other consumer subscriptions or interceptors.

## Acceptance and migration

Original eight HTTP requirements remain native interop obligations. Preserve raw envelope
and native HttpErrorResponse identity, URL composition and QUERY semantics. Historical
facade overload and resource tests ADAPT/MOVE to direct Angular interop; facade/provider
and installer tests REMOVE only with documented migration. See [historical regression mapping](historical-regression-mapping.md) for case-level migration dispositions. Verify those obligations before Build closure. Prepare typed tests for JSON, text, blob, arraybuffer, response and native
event streams. Validate no mandatory runtime import of UI, Core or other entry points.
Operation tests: all four strategies, 100 submissions, bounded queues, FIFO, independent
results, synchronous next/error/empty, throw, cancellation before/after subscribe, reentrancy
in factory and teardown, destroy/reset, ignored/overflow/disposed, nonterminating source,
late emissions, undefined data, previous display identity, error followed by success.
Reactive tests: explicit connect, initial behavior, source completion/error, signal
coalescing, untracked factory reads, debounce, disconnect, manual coexistence, SSR.
Tracking and query tests cover respective requirements. Packed consumer, bundle raw/gzip/
Brotli, native interceptor/options, SSR and all applicable behavioral verification deferred
to unified Test. Build gates: strict TS, native Angular compilation, package exports,
static governance, prepared tests; not READY_FOR_DEPLOY. No claim of resolved upstream
Angular defects: protection applies to resources and scheduling owned by Rivinia only.

## Delivery

H01: approve revised architecture and new requirements (this document).
H02: root package and URL helpers, operation engine, event adapter and per-execution contracts.
H03: opt-in reactive bindings and activity tracking, prepare lifecycle fixtures.
H04: separate shared-query design gate and bounded implementation only if admitted.
H05: migration mapping, package/consumer documentation and final build audit.
No automatic commits, pushes, merge, publication or release change.
