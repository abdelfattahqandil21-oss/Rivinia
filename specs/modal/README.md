# Modal Specifications

Package: @rivinia/modal

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own dialog lifecycle, typed results, close guards, nested dialogs and configurable presentation without queued dialog sequencing.

## Core integration

Logical ownership, overlay layers, dismissal, focus, scroll locks and admitted operation primitives.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/modal/src/lib/services/rivinia-modal.ts`
- `projects/modal/src/lib/services/modal-strategy.ts`
- `projects/modal/ui/src/lib/components/modal-host/modal-host.ts`
- `projects/modal/ui/src/lib/components/modal-dialog/modal-dialog.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### MODAL-LIFE-001: No queue

**Requirement:** Modal MUST NOT provide queued dialog sequencing.

**Acceptance:** No queued lifecycle state or queue strategy exists in the rebuilt API.

### MODAL-LIFE-002: Independent ordering

**Requirement:** Visual stack order MUST remain distinct from logical ownership.

**Acceptance:** Independent roots and nested dialogs can coexist without incorrect descendant relationships.

### MODAL-LIFE-003: Typed result

**Requirement:** Dialog completion MUST settle its documented typed result exactly once.

**Acceptance:** Confirm, cancel, dismiss and forced teardown each follow the defined settlement contract.

### MODAL-LIFE-004: Guarded closing

**Requirement:** User close requests MUST respect applicable synchronous or asynchronous guards.

**Acceptance:** A rejected guard preserves the open dialog and its ownership.

### MODAL-LIFE-005: Nested confirmation

**Requirement:** A guard MUST be able to open an eligible confirmation dialog.

**Acceptance:** A parent awaiting its child's result is not deadlocked by dialog admission policy.

### MODAL-LIFE-006: Descendant policy

**Requirement:** Closing an owner MUST follow the approved descendant policy.

**Acceptance:** Owned descendants are processed without affecting unrelated roots.

### MODAL-LIFE-007: Forced teardown

**Requirement:** Owner destruction MUST remain distinct from ordinary guarded closing.

**Acceptance:** Destroying a host releases resources without leaving unresolved active dialog state.

### MODAL-LIFE-008: Transition safety

**Requirement:** Closing animation and rapid operations MUST NOT settle a dialog more than once.

**Acceptance:** Interrupt or repeat close operations and verify consistent terminal state.

### MODAL-UI-001: Content composition

**Requirement:** Header, body, footer and supported custom content MUST have explicit ownership.

**Acceptance:** Omitting optional content creates no unintended empty layout or actions.

### MODAL-UI-002: Consumer actions

**Requirement:** Consumers MUST own action meaning, permissions, ordering and business effects.

**Acceptance:** Backend-provided actions can change without hardcoded domain permissions in Modal.

### MODAL-UI-003: Action presentation

**Requirement:** The standard action presentation SHOULD support a direct single action and appropriate overflow for multiple actions.

**Acceptance:** Verify one-action, multiple-action and role-filtered configurations.

### MODAL-UI-004: Pending workflow

**Requirement:** Async application work MUST remain distinguishable from dialog lifecycle.

**Acceptance:** Saving without closing and opening nested confirmation are both supported.

### MODAL-INT-001: Interaction scope

**Requirement:** The eligible modal interaction scope MUST retain correct focus and keyboard behavior.

**Acceptance:** Nested dialogs, Select and Menu preserve Escape and Tab contracts.

### MODAL-INT-002: Notification coexistence

**Requirement:** Toast presentation MUST NOT take ownership of Modal dismissal.

**Acceptance:** A visible Toast does not change the eligible Escape target.


## Pending design decisions


Finalize open/close handles, result discriminants, guard ordering,
descendant policy, admission limits, action contracts and transitions.

Minimization, reopening after request failure, and compensating
application operations remain design candidates, not approved APIs.


## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

The [implementation candidate](implementation.md) describes the proposed runtime changes and acceptance matrix. Execution and owner acceptance are required before release.
