# Core: Diagnostics and Trace

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-031 through CORE-CAP-035

## Purpose and scope

Provide optional bounded engineering diagnostics without adding mandatory production tooling.

## Intended consumers

Core and participating domain libraries.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/modal/src/lib/services/rivinia-modal.ts`
- `projects/popup/src/lib/connection/popup-session.ts`
- `projects/popup/src/lib/dismissal/dismissal-coordinator.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-DIAG-001: Optional diagnostics

**Requirement:** Diagnostics MUST NOT be required for normal runtime behavior.

**Acceptance:** Disabling diagnostics preserves observable component behavior.
### CORE-DIAG-002: Bounded retention

**Requirement:** Diagnostic retention MUST be bounded and configurable within the approved contract.

**Acceptance:** High event volume does not cause unbounded memory growth.
### CORE-DIAG-003: Safe payloads

**Requirement:** Diagnostics MUST NOT retain sensitive application data or unnecessary DOM references.

**Acceptance:** Recorded traces contain approved metadata only.
### CORE-DIAG-004: Correlation

**Requirement:** Trace records SHOULD correlate relevant operations, ownership and lifecycle transitions.

**Acceptance:** Nested overlay failures can be traced to their logical ownership and operation context.
### CORE-DIAG-005: Isolation

**Requirement:** Diagnostic consumers MUST NOT control domain state through undocumented internal references.

**Acceptance:** Inspection contracts expose safe readonly representations.
### CORE-DIAG-006: Bundle cost

**Requirement:** Unused optional diagnostics MUST NOT introduce unnecessary production runtime code.

**Acceptance:** Packed consumer builds verify the applicable diagnostic feature isolation.

## Contract direction


Diagnostics report engineering state; they do not own it.

A Modal-specific inspector may present a scoped view
of a shared ownership or trace model.

Inspector UI remains research scope.

Capability composition must not become a mandatory
eager global registry.

Dependency governance belongs to repository tooling,
not Core runtime.


## Edge cases


Excessive event volume; destroyed participants; multiple scopes;
diagnostic callback failure; disabled diagnostics;
sensitive payloads; production consumers without inspectors.


## Non-goals

No mandatory developer UI, network telemetry, production dependency scanner or universal state debugger.

## Pending design decisions

Finalize trace schema, event sink, retention model and optional packaging after consumer review.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
