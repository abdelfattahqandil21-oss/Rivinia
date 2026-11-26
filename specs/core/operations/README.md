# Core: Asynchronous Operations and Timing

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-022 through CORE-CAP-025

## Purpose and scope

Provide reusable operation coordination, cancellation and timing only where common semantics are established.

## Intended consumers

Select, i18n, Modal, Toast and future upload integrations.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/select/src/lib/select-controller.ts`
- `projects/i18n/src/lib/services/rivinia-i18n.ts`
- `projects/modal/src/lib/services/rivinia-modal.ts`
- `projects/toast/src/lib/services/rivinia-toast.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-OPS-001: Operation identity

**Requirement:** Concurrent operations MUST have distinguishable identities and settlement state.

**Acceptance:** Independent operations complete without overwriting each other's result.
### CORE-OPS-002: Latest intent

**Requirement:** A latest-intent policy MUST reject stale completion from superseded operations.

**Acceptance:** Resolve requests in reverse order and verify only the eligible request updates state.
### CORE-OPS-003: Cancellation distinction

**Requirement:** Cancellation requests MUST remain distinct from actual cancellation and ordinary failure.

**Acceptance:** Operations that ignore cancellation cannot mutate state after being superseded.
### CORE-OPS-004: Owner destruction

**Requirement:** Operation completion MUST NOT update a destroyed owner.

**Acceptance:** Destroy the owner while pending and settle the operation afterward without stale mutation.
### CORE-OPS-005: Loading isolation

**Requirement:** Loading state MUST correspond to its owning operation or explicitly defined aggregate.

**Acceptance:** One completed request does not clear another independent pending request.
### CORE-OPS-006: Timing

**Requirement:** Deadline and pause-resume behavior MUST use a consistent documented time source.

**Acceptance:** Deterministic clock tests cover pause, resume, expiry and cancellation.

## Contract direction


Operation coordination does not own network requests.

Different domains may need latest-wins, concurrent,
sequential or explicit exclusion policies.

Do not create a generic queue merely because one
domain requires queued notification behavior.

Cancellation primitives must support non-cooperative operations
through stale-result protection.


## Edge cases


Out-of-order completion; rejected promises; synchronous failure;
cancellation races; owner destruction; timer expiry while paused;
multiple independent pending operations.


## Non-goals

No HTTP transport, retry business policy, modal queue, or upload protocol.

## Pending design decisions

Finalize operation tokens, cancellation adapters, timing contracts and whether shared loading aggregation has sufficient real consumers.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
