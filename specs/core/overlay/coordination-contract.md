# Overlay Coordination Contract: C04a

Status: IMPLEMENTED CANDIDATE; RUNTIME VERIFICATION PENDING

Requirements: CORE-OVL-001 through CORE-OVL-004, CORE-OVL-008,
CORE-OVL-011, CORE-OWN-005 and CORE-OWN-006 (partial coverage).

## Scope

The first slice provides an explicit, independent logical coordinator.
It uses Core ownership identities and owns no DOM, Angular injector,
listener, focus target, positioning style or domain callback.

Registration creates a unique identity and requires a live parent
within the same coordinator and explicit ownership scope when a parent is supplied.
`scopeId?: symbol` is an application-owned identity; omitted scope IDs
share the default scope. Children must supply the same scope ID as their parent.
A passive participant cannot request Escape or outside dismissal.

## Ordering and eligibility

Registration order establishes interaction precedence. The separate
visual order is bottom-to-top and can be promoted independently.
This is desired logical visual ordering, not proof of native top-layer
ordering. Promotion affects only the named identity, not its subtree.

Interaction-disabled participants and their descendants are ineligible.
The most recently registered modal is an interaction barrier until
removed, including while disabled. Only that modal and its descendants
can be eligible while the barrier exists. Register nested modals only
when the domain owner is eligible; native admission remains separate.

## Dismissal resolution

The adapter supplies known overlay identities in event-path order,
innermost first. Unknown identities are ignored.

Escape selects the first eligible participant in the supplied path,
otherwise the latest eligible participant in registration order.
Without a modal barrier, the first recognized path identity limits
resolution to its scope, including passive or disabled path identities.
An unrecognized path uses document-wide precedence. The active modal
barrier remains document-wide.
Outside interaction selects the latest eligible participant within the
active modal scope, or within the targeted eligible root when no modal
exists. Without a targeted root it uses latest eligible precedence.
If the path includes the outside target or one of its descendants,
there is no dismissal request. At most one target is returned.

A target that disallows the requested reason blocks fallthrough.
A resolution is a proposal, never a close, guard invocation or teardown.
The domain must revalidate the identity before acting asynchronously.
Subtree removal deletes logical registrations in children-before-parent
order and leaves independent roots untouched. No callbacks run inside
logical tree mutation. Returned snapshots do not expose internal state.

## Deferred integration

Document scope, DOM path mapping, native dialog and popover order,
interaction activation changes, focus restoration, actual dismissal
negotiation, outside pointer and touch gestures, listener lifetime,
positioning, registration rollback and exclusive activation require
separate design and integration. This slice does not replace Popup.

Tests: `unit-tests/core/overlay-coordinator.spec.ts`.
