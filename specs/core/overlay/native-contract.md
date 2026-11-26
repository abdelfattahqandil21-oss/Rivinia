# Native Dialog and Manual Popover: C04c

Status: IMPLEMENTED CANDIDATE; RUNTIME VERIFICATION PENDING

Requirements: CORE-OVL-001, CORE-OVL-002, CORE-OVL-005,
CORE-OVL-006, CORE-OVL-007, CORE-OVL-008 (partial coverage).

## Native dialog registration

The document adapter accepts an explicit `nativeDialog: true` option.
The panel must be an already-open native modal dialog (`:modal`),
in its own realm, and the participant kind must be `modal`.
The domain opens the dialog before registering it and owns actual
showModal, close, guarded results and focus restoration. Registration
order must agree with native modal opening order. Reopening requires a
fresh registration. Direct DOM use outside this protocol is not coordinated.

The per-dialog cancel listener prevents native automatic closure, including
when dismissal is disallowed. A previously prevented cancel is not dispatched
again. For the latest registered modal only, it resolves the eligible Escape
candidate using logical registration precedence; a child can receive a
`native-cancel` request (which is not necessarily a keyboard event).
A non-dismissible candidate blocks fallthrough. Domain callbacks must handle
this additional reason, and must not assume a KeyboardEvent. A prevented
keydown normally suppresses the browser's native Escape action; real-browser
verification of the actual event sequence remains mandatory.

A native close event retires the registration and descendants when the dialog
is no longer open. An event queued before reopen is ignored while open.
Explicit disposal removes listeners without closing the dialog or executing
business actions. Consumers must explicitly dispose on teardown.

## Manual popover presentation

`raiseManualPopover(panel)` performs an explicit show or hide/show on an
attached native manual popover. The operation does not change logical overlay
order, own the DOM, move focus explicitly or provide a CSS fallback.
It is not a claim that a popover outside a modal's DOM is interactive.
Native focus behavior, beforetoggle handlers, browser top-layer ordering,
unsupported APIs and failure after hide must be handled by the consumer.
Do not invoke promotion on every unrelated state update. Interactive toast
placement and passive notification focus safety require actual consumer design
and browser evidence. No automatic promotion policy is admitted here.

## Verification and remaining scope

Synthetic unit fixtures verify cancellation, retirement and popover call order;
they do not prove browser top-layer behavior. Native dialog backdrop hit testing,
portal/inertness integration, focus safety, actual popover placement, DOM
positioning and observation are pending. Chromium, Firefox and WebKit must
verify the complete integrated contract before release.

Tests: `unit-tests/core/native-overlay.spec.ts`.
