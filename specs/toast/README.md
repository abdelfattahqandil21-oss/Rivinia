# Toast Specifications

Package: @rivinia/toast

Status: PROPOSED

Target: 2.0.0-alpha.2

## Purpose and responsibility

Own notifications, notification queues, actions, duration and notification presentation policies.

## Core integration

Shared visual layering, resource ownership and admitted timing.

Core owns admitted shared mechanisms.
This package owns its domain-specific contracts.

Consumers own application permissions, business
workflows, persistence, and backend policy.

See [Core specifications](../core/README.md).

## Historical evidence

Baseline: 0f3c63eb447027cbfd1fd0add1a13ae43fda2d78

- `projects/toast/src/lib/services/rivinia-toast.ts`
- `projects/toast/ui/src/lib/components/toast-list/toast-list.ts`

Paths are relative to the historical reference.
Existence of these paths does not constitute
complete regression classification.

## Requirements

### TOAST-LIFE-001: Notification identity

**Requirement:** Each active or queued notification MUST have stable identity.

**Acceptance:** Update and remove one notification without modifying unrelated notifications.

### TOAST-LIFE-002: Queue policy

**Requirement:** Notification queue and overflow behavior MUST be explicit.

**Acceptance:** Capacity and overflow cases follow the approved notification policy.

### TOAST-TIME-001: Duration

**Requirement:** Notification timing MUST support documented pause, resume and expiry semantics.

**Acceptance:** Deterministic clock tests cover expiry and overlapping pause reasons.

### TOAST-TIME-002: Timer cleanup

**Requirement:** Removed notifications MUST release their owned timing resources.

**Acceptance:** Repeated notification creation and removal does not leak timers.

### TOAST-UI-001: Actions

**Requirement:** Notification actions MUST have explicit invocation and dismissal semantics.

**Acceptance:** Action invocation does not accidentally execute twice or dismiss unrelated items.

### TOAST-OVL-001: Visual coexistence

**Requirement:** Toast presentation MUST respect native top-layer constraints.

**Acceptance:** Toast and nested modal fixtures verify actual presentation order.

### TOAST-OVL-002: Interaction isolation

**Requirement:** Ordinary notifications MUST NOT steal focus or Escape ownership.

**Acceptance:** Keyboard interaction remains in the eligible modal or floating panel.

### TOAST-A11Y-001: Announcements

**Requirement:** Notifications MUST use appropriate accessible announcement behavior.

**Acceptance:** Screen-reader semantics distinguish supported urgency and interaction cases.


## Pending design decisions

Queue limits, overflow, timing and actions are described in the implementation candidate. Interactive notification placement inside Rivinia Modal remains a separate integration gate.

## Implementation gate

Approve exact public contracts, defaults, dependencies,
lifecycle semantics, and entry points before implementation.

Prepare acceptance tests during Build.

Executed runtime evidence and outstanding release gates are recorded in the [implementation checkpoint](implementation.md). Development closure does not imply release approval.
