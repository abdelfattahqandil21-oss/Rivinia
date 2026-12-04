# @rivinia/http

`2.0.0-alpha.2` alpha candidate for Angular 22.3 and RxJS 7; not published.
Use Angular HttpClient directly; Rivinia coordinates explicit asynchronous
operations without replacing the native transport or interpreting business
responses. Alpha readiness does not imply stable readiness.

## Entry points

| Entry | Responsibility |
| --- | --- |
| `@rivinia/http` | Pure URL composition and restricted API URL resolution. |
| `@rivinia/http/operation` | Owner-scoped operations, execution handles, signals and bounded scheduling. |
| `@rivinia/http/events` | Select the first final native HttpResponse from an event stream. |
| `@rivinia/http/reactive` | Opt-in browser signal or Observable bindings. |
| `@rivinia/http/tracking` | Explicit activity aggregation and optional Angular interceptor. |
| `@rivinia/http/query` | Browser-only explicit scoped reads, in-flight sharing and optional bounded retention. |

Shared queries are opt-in through the query entry point. No automatic request, retry, token injection, response unwrapping or cache is installed.

## Manual execution

Register Angular `provideHttpClient()` in the application. In an injection context:

```ts
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { joinUrl } from '@rivinia/http';
import { createRiviniaOperation } from '@rivinia/http/operation';

class TicketService {
  private readonly http = inject(HttpClient);
  readonly tickets = createRiviniaOperation({
    concurrency: 'switch',
    retainPreviousData: true,
    execute: (page: number) =>
      this.http.get<unknown>(joinUrl('/api', 'tickets'), { params: { page } }),
  });

  load(page: number) {
    return this.tickets.execute(page);
  }
}
```

Construction does not execute the factory. Use an explicit `injector` outside an injection context. `start(input)` returns a unique handle with `id`, `state()`, `result` and `cancel()`. `execute(input)` returns the same result promise. Operational outcomes are success, error, cancelled (with reason), ignored, overflow, timed-out or disposed. Successful HTTP bodies and errors remain unchanged; a successful transport does not imply business success. Input objects are passed by reference, so use immutable snapshots for queued work. The first emitted value settles an operation and stops the subscription; empty completion is an error. Nonterminating sources need explicit cancellation or a deadline.

| Strategy | Behavior |
| --- | --- |
| `switch` | Supersede previous work. |
| `exhaust` | Ignore new work while busy. |
| `concat` | One active execution, bounded FIFO queue (default 64). |
| `merge` | Bounded parallel executions (default 4), bounded FIFO queue (default 64). |

Merge concurrency accepts 1–64; merge/concat queue capacity accepts 0–1024. Overflow rejects the newest submission. `timeoutMs` is optional and starts at running-slot reservation, not queue admission. `summary()` represents the latest accepted submission, not the last completion. `displayData()` may retain one previous value when explicitly requested, marked `previous`; a latest failure clears it. This is not a cache. Use `pendingCount()`, `queuedCount()`, `active()` and `isPending()` for aggregate activity. `reset()` clears state and cancels owned work. `dispose()` and injector destruction release resources. Cancellation of a subscription does not reverse server-side mutations.

## Native events and QUERY

Use Angular `http.query(...)` directly. QUERY support depends on server, proxy and CORS configuration. For progress, use native `observe: 'events'` with `selectRiviniaHttpResponse()` in the factory. The adapter forwards native events to optional `onEvent` and returns the first final HttpResponse; do not pass raw event streams to first-value operations. Upload progress depends on Angular's chosen backend.

## Reactive binding and activity

`connectRiviniaOperation(operation, source, options)` is explicit, browser-only in this alpha. A signal binding skips the first effect sample unless `initial: true`; Observable bindings consume real emissions. Optional `debounceMs` and `equal` control admission. Consumer callbacks run outside dependency tracking. A reentrant comparator must not overwrite a newer observation with an older sample. Disconnect cancels binding-owned work only; the chosen shared operation strategy may still supersede manual submissions. Native Angular resources remain available for reactive reads and SSR.

`createRiviniaActivity([operationA, operationB])` aggregates explicit sources. For native HTTP activity use `provideRiviniaHttpTracking({ groups: ['uploads'] })` together with Angular `provideHttpClient(withInterceptors([riviniaHttpTrackingInterceptor]))`. Inject `RiviniaHttpActivity` to read counts. Use the exported HttpContext tokens for skip/group selection. Tracking is injector-scoped, does not retain payloads, and does not register an interceptor automatically. Retry outside tracking counts separate subscriptions; retry inside tracking counts one tracked subscription. Avoid aggregating both an operation and its own native request unless double counting is intended.

## Optional shared reads

The query registry is browser-only. Create it in an injection context (or pass an injector), and share that instance only within the intended application identity scope. Define each loader once with `defineRiviniaQuery`; the definition object and canonical primitive tuple identify entries. Acquiring does not fetch. Release each handle when its observer is destroyed.

```ts
import { HttpClient } from '@angular/common/http';
import { DestroyRef, inject } from '@angular/core';
import { createRiviniaQueryRegistry, defineRiviniaQuery } from '@rivinia/http/query';

class ReferenceDataService {
  private readonly http = inject(HttpClient);
  readonly registry = createRiviniaQueryRegistry();
  readonly governorates = defineRiviniaQuery({
    load: (key: readonly [string, string]) => this.http.get<unknown>('/api/governorates', {
      params: { tenant: key[0], locale: key[1] },
    }),
    retention: { staleTime: 60_000, gcTime: 300_000 },
  });

  clearIdentity() {
    this.registry.clear();
  }
}

class GovernorateReader {
  private readonly service = inject(ReferenceDataService);
  readonly handle = this.service.registry.acquire(this.service.governorates, ['tenant-id', 'ar']);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.handle.release());
  }

  load() {
    return this.handle.fetch();
  }
}
```

`fetch()` joins an identical pending generation, or starts fresh work unless explicit retention permits a fresh hit. `refresh()` supersedes pending work even within a full capacity slot. `invalidate()` cancels and clears without refetching. `release()` permanently detaches that handle; final release aborts pending work. Successful inactive entries are retained only with explicit positive `gcTime`. Defaults: 128 entries, 16 concurrent generations (clamped to entry limit), 256 observers. Capacity failure never evicts active entries. No automatic background refetch, stale timers, persistent storage, or implicit mutation invalidation. No request or timer is activated by SSR. Use native `httpResource` for SSR reads.

Use explicit opaque scope identifiers, not credentials, and clear the registry when identity or permissions change. Sharing is not an authorization boundary. Retention limits count resources, not payload bytes. Native browser/proxy/interceptor caching is independent. Payloads are held by reference; treat them as immutable. Query state settles in a promise microtask. `QUERY` is a separate native HTTP verb.

## URLs and migration

`joinUrl` preserves historical boundary joining and absolute HTTP(S) endpoint passthrough; it is not a security check. `resolveRiviniaApiUrl` requires a trusted absolute HTTP(S) base and restrictive ASCII path segments; use Angular HttpParams separately. It rejects traversal, encoded paths, query/fragment syntax and origin escape. It is not SSRF, DNS, redirect or authorization protection.

The alpha.1 facade, providers, resource wrapper and installer are retired. Use native Angular HttpClient and httpResource, adding only the Rivinia entry points needed. See the repository HTTP specifications for the regression mapping and pending acceptance. This candidate has not passed the coordinated Test/release campaign.
