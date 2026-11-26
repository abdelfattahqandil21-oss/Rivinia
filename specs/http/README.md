# Http Specifications

Package: @rivinia/http

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own typed Angular HTTP transport conveniences, URL composition and resource-oriented request contracts.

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


## Pending design decisions

Finalize supported Angular version, QUERY signature, overloads, resource factories, provider scopes and optional setup tooling.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

No runtime acceptance tests have been executed.
