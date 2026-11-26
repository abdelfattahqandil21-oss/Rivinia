# HTTP V2 — Research and acceptance notes

Status: proposed design evidence; no runtime verification. Source baseline and package scope are defined in [architecture design](architecture-design.md).

## External evidence and decisions

- [Angular HTTP requests](https://angular.dev/guide/http/making-requests): cold request observables and native cancellation, native transport/cache/options. Keep HttpClient, including native QUERY. No duplicate subscription. Disabling Rivinia sharing does not disable browser, interceptor, proxy or server caches.
- [Angular effects](https://angular.dev/guide/signals/effect) and [signals](https://angular.dev/guide/signals): dependencies are dynamic; isolate consumer factory, subscription and callbacks from the binding effect. A signal is a coalesced state source, not an event log.
- [Angular Signal Forms submission](https://angular.dev/guide/forms/signals/form-submission): native submit owns validation and submission UI; the operation result is awaitable and can be mapped by the consumer. No Forms dependency.
- [NgRx issue 4980](https://github.com/ngrx/platform/issues/4980), [issue 4755](https://github.com/ngrx/platform/issues/4755): dropped inputs and stream failures motivate explicit settlement and recovery. These are examples of developer needs, not claims of unresolved bugs in current releases.
- [NgRx Toolkit mutations](https://ngrx-toolkit.angulararchitects.io/docs/mutations): already offers awaitable operations and four concurrency adapters; Rivinia must demonstrate independent ownership, bounded scheduling and per-execution cancellation rather than claim the idea is novel.
- [RxJS mergeMap](https://rxjs.dev/api/operators/mergeMap), [concatAll](https://rxjs.dev/api/operators/concatAll): active concurrency alone does not bound a backlog. Cap admitted work and return explicit overflow.
- [TanStack Query cancellation](https://tanstack.com/query/latest/docs/framework/angular/guides/query-cancellation), [defaults](https://tanstack.com/query/latest/docs/framework/angular/guides/important-defaults), [mutations](https://tanstack.com/query/latest/docs/framework/angular/guides/mutations): mature alternative for shared server state; do not compete on breadth in alpha. Sharing, staleness, retention and cancellation are separate policy decisions.
- [OWASP SSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html): exact origin and path validation is a narrow boundary, not complete SSRF prevention. Redirects, DNS, proxy parsing and server-side enforcement remain outside the helper.

This is qualitative research, not a market survey, benchmark, or exhaustive competitor source audit.

## Acceptance additions

| Scenario | Required observable outcome |
| --- | --- |
| Ticket filters edited but not applied | No HTTP until manual submission; each accepted execution invokes factory anew. |
| Rapid pagination, old transport completes late | Superseded handle settles, latest summary unchanged by stale notifications. |
| Parallel uploads | Independent results and native progress; configured active and queue limits. |
| Submit clicked twice | First runs, second settles ignored; no pending Promise for ignored submit. |
| 100 simultaneous submissions | Capacity bounds hold; every rejected handle settles. |
| Queued input object mutated by caller | Document by-reference semantics; demonstrate immutable input snapshot recipe. |
| Event sequence Sent, progress, response | Exactly one subscription and one terminal result; no premature unsubscribe. |
| Native event error or no response | Original error or explicit empty-result protocol error. |
| Source never emits | Explicit cancellation/deadline settles and tears down; no automatic retry. |
| Synchronous source and teardown reentrancy | Identity reserved before user code; at-most-once settlement and no leaked subscriber. |
| Reactive source reads incidental auth/theme signals | Only declared input triggers execution; manual calls remain unaffected by disconnect. |
| Reactive source errors or debounce disposed | Separate binding error/cleanup; inner error does not stop later source emissions. |
| Root service vs component vs SSR injector | Explicit owner determines lifetime; destruction isolates scopes. |
| User or tenant changes | Consumer cancels/resets old operation and clears scoped query state; no global storage. |
| URL origin/path boundary | Plain join remains non-validating; strict helper rejects ambiguous input before normalization. |
| CORS, redirect, proxy, auth | Native behavior and responsibility documented; no claim of full security enforcement. |
| Signal Forms submit | Await actual handle; consumer maps errors; no dependency on Forms. |
| Independent HttpClient features | Native method, options, response identity and interceptor behavior preserved. |

## Delivery priorities and non-goals

P0: operation, events, URL helpers, bounded concurrency, teardown and explicit outcomes.
P1: reactive binding and optional scoped tracking. P2: shared queries only after detailed
registry contract and capacity evidence. Named APIs, authentication, retry engines, generic
endpoint DSL, offline/optimistic updates, alias-only operators and installer automation are
not alpha scope. Do not force a single HTTP architecture onto the consumer. Any future
sharing of the generic scheduler with Core requires a separate admission decision.
