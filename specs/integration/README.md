# Cross-Library Integration

Status: PROPOSED

## INT-OVL-001: Nested dismissal

A Modal A owns Modal B which owns a Select or Menu.

Escape MUST dismiss one eligible participant at a time.
Independent overlay roots must remain unaffected.

Acceptance: verify Select, B and A dismissal ordering
with keyboard focus restoration in all required browsers.

## INT-OVL-002: Notification coexistence

Toast visual presentation MUST NOT replace the active
interaction owner.

Acceptance: display notifications above nested dialogs
and verify that Escape and focus remain correctly scoped.

## INT-OVL-003: Disabled active controls

Disabling or removing active Select, Menu or Datepicker
owners MUST follow their approved cleanup contracts.

Acceptance: verify pointer, keyboard and owner-destruction
cases without stale overlays or unintended commits.

## INT-FORM-001: Guarded application workflows

Application forms within Modal MUST remain capable of
consumer-owned dirty checking and nested confirmation.

Acceptance: exercise valid and invalid forms, pending
requests, rejected guards, confirmation and cancellation.

## INT-DATA-001: Complex data workflows

Table MUST remain composable with Select filters,
Datepicker criteria, Menu actions, Modal editing and Toast.

Acceptance: exercise nested data, grouped headers,
merged cells, editable cells, server-owned filtering,
pagination and backend-driven row actions.

## INT-ENV-001: Theme and language

Theme and i18n changes MUST preserve valid active
component state and applicable layout contracts.

Acceptance: switch theme and Arabic/English direction
while relevant controls and nested overlays are active.

## INT-PERF-001: Lazy feature composition

Independent lazy feature routes MUST NOT introduce
unnecessary duplicate shared implementation or shared
mutable consumer state.

Acceptance: inspect production chunks and exercise
multiple independent instances across lazy routes.

## INT-LIFE-001: Resource cleanup

Integrated component destruction MUST release all
owned resources without destroying unrelated owners.

Acceptance: repeat navigation, open-close, cancellation
and host-destruction scenarios and compare resource counts.

## Verification scope

Integration requirements supplement rather than replace
the owning library requirements.
