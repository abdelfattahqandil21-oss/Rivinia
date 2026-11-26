# Configuration and Events

## CV-API-007: Configuration

Use cohesive typed configuration contracts.

Specify defaults, absence, precedence, invalid values,
and update semantics.

Reject unsupported legacy configuration when detectable.

Do not silently accept invalid runtime configuration
where it would violate an invariant.

## CV-API-008: Events and results

Document payload, ordering, timing, frequency,
and ownership of each event.

Specify whether an operation reports a request,
completion, cancellation, failure, or state change.

Do not promise synchronous or asynchronous ordering
without a verified contract.

## CV-API-009: Extensibility

Prefer composition and explicit extension points.

Support templates, callbacks, adapters, or policies
only when a meaningful consumer use case requires them.

Do not expose private implementation objects as
an accidental customization mechanism.

Enforcement: contract tests and API review.
