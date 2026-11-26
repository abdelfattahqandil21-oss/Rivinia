# Core: Resource Ownership and Scheduling

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-004, CORE-CAP-005, CORE-CAP-006

## Purpose and scope

Provide reusable ownership and cleanup mechanisms for browser and asynchronous resources.

## Intended consumers

Overlay, Menu, Select, Modal, Toast, Theme and i18n.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/popup/src/lib/connection/auto-update.ts`
- `projects/popup/src/lib/connection/popup-session.ts`
- `projects/toast/src/lib/services/rivinia-toast.ts`
- `projects/menu/src/lib/menu-controller.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-RES-001: Resource ownership

**Requirement:** Every acquired resource MUST have an identifiable owner.

**Acceptance:** Dispose an owner and verify release of each owned listener, observer, timer and subscription.
### CORE-RES-002: Idempotent terminal cleanup

**Requirement:** Terminal cleanup MUST be safe when requested repeatedly.

**Acceptance:** Repeated disposal produces no duplicate cleanup or notification.
### CORE-RES-003: Partial acquisition failure

**Requirement:** Failed initialization MUST release resources already acquired.

**Acceptance:** Inject failure after each acquisition step and verify cleanup.
### CORE-RES-004: Shared observation

**Requirement:** Observation MAY be shared only across compatible targets, options and lifetime contracts.

**Acceptance:** Removing one observer consumer does not disconnect others.
### CORE-RES-005: Scheduled work

**Requirement:** Superseded or disposed scheduled work MUST NOT mutate inactive state.

**Acceptance:** Dispose before RAF or timer execution and verify no callback-driven state mutation.
### CORE-RES-006: Bounded resources

**Requirement:** Repeated activation and deactivation MUST NOT cause unbounded resource growth.

**Acceptance:** Repeated open-close cycles return to the documented listener, observer and timer baseline.

## Contract direction


Disposable resources and scheduling handles have terminal semantics.

A resource owner can release individual registrations
without destroying unrelated registrations.

Choose scheduling and observation sharing by measured need.
Do not introduce a mandatory global observer pool.


## Edge cases


Reentrant cleanup; registration during disposal;
callback exceptions; queued microtasks; stale observers;
rapid activation; owner destruction during scheduled work.


## Non-goals

No universal task runtime, custom reactive framework or mandatory scheduling service.

## Pending design decisions

Finalize cleanup ordering, error aggregation, cancellation semantics and observer-sharing feasibility.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
