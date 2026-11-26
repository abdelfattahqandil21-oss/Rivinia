# Lifecycle and Resource Ownership

Convention: CV-06

## CV-LIFE-001: Ownership

Every acquired resource has an identifiable owner
and a defined cleanup path.

Resources include listeners, observers, subscriptions,
timers, animation handles, object URLs, and requests.

Ownership is logical and need not match DOM ancestry.

## CV-LIFE-002: Lifetime

Separate construction, initialization, activation,
deactivation, and terminal cleanup when applicable.

Do not require phases that an entity does not need.

## CV-LIFE-003: Cleanup

Cleanup must be deterministic and safe against
repeated invocation where the contract permits it.

Define behavior after terminal cleanup.

Release owned resources on partial initialization failure.

## CV-LIFE-004: Hierarchies

Distinguish parent ownership, sibling relationships,
logical descendants, physical DOM ancestry,
and presentation order.

Prevent cycles and invalid ownership relationships.

Do not destroy unrelated scopes or independent roots.

## CV-LIFE-005: Async safety

Prevent stale operations from mutating destroyed
or superseded state.

Document cancellation, reentrancy, failure, and
resource release semantics.

Enforcement: lifecycle tests, browser resource checks,
static analysis, and ownership review.
