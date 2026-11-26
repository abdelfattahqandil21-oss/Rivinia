# Http Specifications

Package: @rivinia/http

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own explicit asynchronous HTTP operation coordination, optional reactive bindings, bounded request sharing and activity tracking, and independent URL helpers. Native Angular HttpClient and consumer-owned response semantics remain authoritative.

## Core integration

No mandatory dependency on Core without demonstrated need.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/http/src/lib/services/rivinia-http.ts`
- `projects/http/src/lib/models/http-options.ts`
- `projects/http/src/lib/utils/http-utils.ts`
- `projects/http/src/lib/providers/provide-http.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

Capability codes: REQ (native transport interoperability), URL (URL composition), INT (Angular pipeline), POL (consumer policy), PERF (isolation), OP (operation lifecycle), RX (reactive bindings), QRY (sharing and retention), SEC (security boundaries), TRK (activity). The eight existing identifiers retain their native interop obligations; they do not mandate a facade.

### HTTP-REQ-001: Transport methods

**Requirement:** Supported HTTP methods MUST delegate to verified Angular HttpClient contracts.

**Acceptance:** Request method, URL, body and options are verified using Angular HTTP testing.

### HTTP-REQ-002: QUERY support

**Requirement:** QUERY support MUST use the actual approved Angular HttpClient API when available.

**Acceptance:** Compile and exercise the documented QUERY request signature against the installed Angular version.

### HTTP-REQ-003: Response typing

**Requirement:** Response type and observation mode MUST remain correctly typed.

**Acceptance:** JSON, text, binary, response and event modes compile according to supported contracts.

### HTTP-REQ-004: Option preservation

**Requirement:** Per-request transport options and context MUST reach Angular correctly.

**Acceptance:** Headers, params, credentials and context preserve documented semantics.

### HTTP-URL-001: URL composition

**Requirement:** Base and resource URL composition MUST be deterministic.

**Acceptance:** Absolute URLs, relative paths and slash boundaries follow the approved policy.

### HTTP-INT-001: Angular pipeline

**Requirement:** HTTP MUST preserve Angular interceptor composition.

**Acceptance:** Consumer interceptors observe requests through the expected Angular pipeline.

### HTTP-POL-001: Consumer policy

**Requirement:** HTTP MUST NOT impose application-specific envelope, authentication or retry policies.

**Acceptance:** Different application response models work without forced unwrapping.

### HTTP-PERF-001: Dependency isolation

**Requirement:** HTTP MUST NOT import UI infrastructure unnecessarily.

**Acceptance:** A packed HTTP consumer contains no unneeded overlay or form-control runtime.


### HTTP-OP-001: Explicit execution

**Requirement:** Construction MUST NOT subscribe or issue an operation.

**Acceptance:** Create and inspect an operation without executing; verify zero requests.

### HTTP-OP-002: Concurrency

**Requirement:** Accepted executions MUST follow the explicitly selected switch, merge, concat or exhaust policy with finite capacity.

**Acceptance:** Overlap calls, verify ordering, cancellation, ignored and overflow outcomes, and capacity limits.

### HTTP-OP-003: Settlement

**Requirement:** Every execution MUST settle at most once and MUST settle when rejected, cancelled, disposed, or its source terminates under the documented protocol.

**Acceptance:** Synchronous emissions, exceptions, empty completion, cancellation, queued cancellation, late emissions and reentrancy.

### HTTP-OP-004: Operation ownership

**Requirement:** Owned subscriptions, pending work and lifecycle hooks MUST be released on disposal.

**Acceptance:** Destroy active and queued operations, verify teardown and no subsequent state writes.

### HTTP-OP-005: Independent state

**Requirement:** Concurrent execution outcomes MUST remain independently observable without stale writes to the summary state.

**Acceptance:** Complete parallel requests out of order; verify per-execution results, summary identity and exact counts.

### HTTP-OP-006: Raw outcomes

**Requirement:** Operation values and transport errors MUST be preserved without implicit mapping or retries.

**Acceptance:** Falsy and undefined values, nested envelopes, native errors and error followed by successful execution.

### HTTP-RX-001: Opt-in reactivity

**Requirement:** Reactive execution MUST be explicitly connected and observe only declared inputs.

**Acceptance:** No construction request, opt-in initial emission, incidental signal reads, debounce cancellation, binding teardown and feedback-loop fixtures.

### HTTP-QRY-001: Explicit sharing

**Requirement:** If the optional shared-query entry point is admitted, only opted-in observers of the same scoped definition and canonical key MAY share an in-flight source.

**Acceptance:** Matching and distinct keys, manual fresh requests, disabled sharing and final-observer cancellation.

### HTTP-QRY-002: Bounded retention

**Requirement:** For admitted shared queries, post-completion retention MUST be opt-in, finite and bounded by registry capacity.

**Acceptance:** No retention by default, stale and expiry timers, capacity overflow, clear and destroy.

### HTTP-QRY-003: Generation safety

**Requirement:** For admitted shared queries, invalidation and identity changes MUST prevent obsolete query generations from publishing.

**Acceptance:** Refresh during flight, clear identity, independent registries, late emissions and SSR scope isolation.

### HTTP-SEC-001: Validated URL resolution

**Requirement:** The strict endpoint helper MUST reject inputs outside its documented origin and path containment policy.

**Acceptance:** Reject foreign origins, userinfo, scheme-relative URLs, dot segments, encoded separators, backslashes and ambiguous paths; preserve legitimate paths.

### HTTP-SEC-002: Data isolation

**Requirement:** HTTP coordination MUST NOT create global shared user state or log request credentials or response payloads by default.

**Acceptance:** Separate injectors, identity clear, destroy, no logging or persistence and no automatic credential propagation.

### HTTP-TRK-001: Activity accounting

**Requirement:** Opt-in activity tracking MUST account for each owned subscription exactly once until termination.

**Acceptance:** Concurrent subscriptions, error, cancellation, synchronous throws, skip context, retry ordering and independent groups.

### HTTP-OP-007: Final result and event separation

**Requirement:** An HTTP event stream MUST NOT be interpreted as a completed response before a final response event when using the admitted event adapter.

**Acceptance:** Sent, headers, progress, response, error, empty completion, callback failure and cancellation exercise one subscription; final response and raw event identities are preserved.

### HTTP-OP-008: Explicit execution deadline

**Requirement:** An optional execution deadline MUST settle running work and release owned resources without retry or server rollback claims.

**Acceptance:** Deadline starts on admission to a running slot; queue waiting is excluded; timeout, cancellation, synchronous completion and late notification races settle once.

## Pending design decisions

Review and approve [operation-centric architecture](architecture-design.md). Native overloads, options and QUERY are verified through direct HttpClient use. See [historical regression mapping](historical-regression-mapping.md) and [research and acceptance notes](research-and-acceptance.md). All new contracts are proposed; no runtime acceptance is asserted.

## Detailed Build contracts

- [H02 implementation and naming contract](implementation-contract.md)
- [H03 reactive and tracking contract](reactive-tracking-contract.md)
- [H04 admitted shared-query contract](shared-query-contract.md)
- [Acceptance, research and Build gates](implementation-acceptance.md)

H02/H03 are committed; H04 is explicitly admitted for Build. No runtime acceptance is asserted.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
