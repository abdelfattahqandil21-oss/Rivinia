# Document Overlay Adapter: C04b

Status: IMPLEMENTED CANDIDATE; RUNTIME VERIFICATION PENDING

Requirements: CORE-OVL-002, CORE-OVL-003, CORE-OVL-004,
CORE-OVL-007, CORE-OVL-008, CORE-OVL-010 and CORE-OVL-012
(partial coverage), CORE-RES-001 through CORE-RES-003.

## Contract

`registerDocumentOverlay(options)` registers a connected panel,
optional origin, logical overlay options and synchronous dismissal
request callback. It returns a document-scoped ownership handle.
An optional disposal notification runs after logical retirement.
The domain owns close guards, results, focus and actual DOM removal.
Registration does not move, show, position or hide the panel.

A private WeakMap associates one coordinator and listener scope with
each live document. Document participants share the modal barrier;
logical independent roots remain distinct. Parent identities must
belong to the same document coordinator and ownership scope.
Consumers may provide a stable application-owned `scopeId` symbol;
all children must supply the same symbol as their parent. Omitted IDs
share the default document scope. The modal barrier and unknown-path
fallback remain document-wide. Duplicate panel registration,
detached participants, foreign origins and closed shadow roots are
rejected. An origin may be shared; a panel match precedes origin
matches at the same path node, followed by newest registration order.

## Events

Five document listeners are installed on first registration and removed
on final retirement. Keydown is observed in bubble phase so prior
preventDefault is honored. Escape ignores repeated and composing keys.
A resolved Escape request calls preventDefault before notifying its
owner; no propagation stop or automatic closure is performed.

Outside interaction uses primary, left-button pointerdown and pointerup.
The initial candidate must still be the resolved candidate at release.
Pointer movement greater than 10 CSS pixels, cancellation, another
pointerdown, a prevented event or a touch duration over 500 ms cancels
that gesture. The adapter does not prevent ordinary outside pointer
behavior. Pointer capture and stopped propagation can limit observable
events; real-browser gesture coverage remains required.

The logical coordinator retains its C04a path-first Escape and outside
root rules. A request is not a confirmed close. Its callback may dispose
the registration synchronously or delegate to a domain guard.

## Lifetime

Disposal removes the logical subtree, invalidates all corresponding
handles, releases the final document listener scope if empty, then
runs disposal notifications children-before-parent. One failing
notification does not prevent the others; failures are aggregated.
The handle does not own the panel DOM or a domain close result.

Consumers must dispose explicitly on owner destruction. Disconnected
participants are also retired at a MutationObserver delivery or on the
next eligible Escape or pointer interaction, whichever detects removal
first. One observer watches document child-list changes and one shared
observer per needed open shadow root observes physical ancestry. Roots
are refreshed after registration, removal and mutation delivery.
Same-turn detach and reattach in the same document is preserved.
Moving into a closed root is terminal when detected. Observers are
released when unused; callbacks report cleanup failures after all
currently disconnected entries have been considered. Explicit owner
disposal is still required for logical destruction with connected DOM.
This does not own an independent positioning handle; consumers must
compose both handles in the domain lifetime.

## Deferred

Native dialog cancel/close and backdrop integration, actual top-layer
promotion, DOM positioning, auto-update observation, exclusive groups,
focus restoration, scroll locks, and Angular lifetime adapters remain
separate contracts. A non-dismissible native dialog still needs its
native cancel policy. No claim of complete Popup replacement is made.

Tests: `unit-tests/core/document-overlay.spec.ts`.
