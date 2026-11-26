# Core: Overlay Coordination

Status: PROPOSED

Owner: @rivinia/core

Capability candidates: CORE-CAP-009, CORE-CAP-010, CORE-CAP-011, CORE-CAP-012

## Purpose and scope

Coordinate floating and top-layer participants while keeping visual stacking, ownership and interaction separate.

## Intended consumers

Select, Menu, Datepicker, Modal and Toast.

## Historical source evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

The following paths are relative to the historical reference.

- `projects/popup/src/lib/connection/connect-popup.ts`
- `projects/popup/src/lib/connection/popup-session.ts`
- `projects/popup/src/lib/dismissal/dismissal-coordinator.ts`
- `projects/modal/ui/src/lib/components/modal-host/modal-host.ts`
- `projects/datepicker/ui/src/lib/services/datepicker-panel-registry.ts`
- `projects/toast/ui/src/lib/components/toast-list/toast-list.ts`

They identify evidence to retain or replace, not
implementation contracts that must be copied unchanged.

## Requirements

### CORE-OVL-001: Separate ordering models

**Requirement:** Visual order, ownership hierarchy and interaction eligibility MUST be represented independently.

**Acceptance:** A visually topmost Toast does not become the modal Escape or focus owner.
### CORE-OVL-002: Nested Escape

**Requirement:** One Escape interaction MUST resolve one eligible dismissal target within the applicable interaction scope.

**Acceptance:** Nested Select inside Modal B inside Modal A dismisses Select, then B, then A on separate Escape interactions.
### CORE-OVL-003: Event ownership

**Requirement:** Dismissal MUST consider applicable event paths and logical ownership rather than registration order alone.

**Acceptance:** Events within a parent, child or sibling panel resolve the documented eligible target.
### CORE-OVL-004: Outside interaction

**Requirement:** Outside interaction MUST distinguish owned descendants and unrelated participants.

**Acceptance:** Clicks inside an owned child do not incorrectly dismiss its parent.
### CORE-OVL-005: Native top layer

**Requirement:** Native dialog and popover behavior MUST be incorporated without assuming z-index can override the native top layer.

**Acceptance:** Browser fixtures verify native modal, nested floating panels and notification presentation.
### CORE-OVL-006: Inertness

**Requirement:** Interactive overlay content MUST remain reachable within the applicable native modal constraints.

**Acceptance:** A child panel inside a modal remains pointer and keyboard interactive.
### CORE-OVL-007: Connection lifetime

**Requirement:** A connection MUST validate its participants and release resources on terminal removal.

**Acceptance:** Detached origin, detached panel, failed setup and owner destruction leave no active connection.
### CORE-OVL-008: Dismissal negotiation

**Requirement:** A requested dismissal MUST remain distinguishable from completed closure and forced teardown.

**Acceptance:** Rejected domain guards leave the participant and its ownership state consistent.
### CORE-OVL-009: Exclusive activation

**Requirement:** Exclusive activation MUST be scoped to explicitly configured compatible participants.

**Acceptance:** Activating one datepicker may replace another in its group without closing unrelated overlays.
### CORE-OVL-010: Listener lifetime

**Requirement:** Document-level coordination MUST release global resources when no eligible participants remain.

**Acceptance:** Repeated mixed overlay operations return to the document resource baseline.
### CORE-OVL-011: Closing transitions

**Requirement:** Presentation transitions MUST NOT leave stale interaction ownership after completion.

**Acceptance:** Rapid reopen, interrupted animation and terminal cleanup preserve the correct eligible participant.
### CORE-OVL-012: Input modality

**Requirement:** Pointer and touch dismissal MUST distinguish intentional outside activation from scrolling gestures.

**Acceptance:** Touch scrolling, pointer cancellation and multi-pointer cases do not cause unintended dismissal.

## Contract direction


Separate connection, positioning, layer order,
dismissal coordination and domain close policy.

Use logical parent relationships even where a panel
is rendered in a different physical DOM location.

Modal and Toast retain their domain-specific policies.
A Toast may be visually above a dialog without taking
ownership of Escape or keyboard focus.

Native top-layer participation requires browser evidence.


## Edge cases


Nested dialogs; nested Select and Menu; projected actions;
disabled triggers while open; native dialog cancellation;
unrelated roots; shadow event paths; stale parents;
duplicate panel registration; partial connection failure;
touch scrolling; exit transitions; externally removed DOM.


## Non-goals

No modal result handling, selection policy, calendar state or notification queue in the overlay mechanism.

## Pending design decisions

Finalize participant contracts, native top-layer integration, dismissal negotiation, duplicate registration semantics, layer ownership and exclusive-group API.

## Verification

Each requirement must receive applicable acceptance evidence.

Prepare pure logic, Angular integration, browser, SSR,
resource cleanup, and packed-consumer coverage as relevant.

No acceptance case is reported as executed in this document.
