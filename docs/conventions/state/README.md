# State Management

Convention: CV-07

## CV-STATE-001: Single owner

Each mutable state domain has one authoritative owner.

Do not mirror state into multiple writable signals
or services without a real synchronization boundary.

## CV-STATE-002: Derived state

Derive values from authoritative state.

Do not persist derived values unnecessarily or
use effects for ordinary derivation.

## CV-STATE-003: Isolation

Independent component instances retain independent
mutable state unless sharing is explicitly configured.

Shared runtime infrastructure must not accidentally
share consumer values across instances.

## CV-STATE-004: Operations

Model pending, completed, failed, cancelled, and
superseded operations when applicable.

Choose latest-wins, sequential, concurrent, or other
operation policy according to the owning contract.

Do not apply one global concurrency policy to
every capability.

## CV-STATE-005: Consumer ownership

Libraries own generic UI and infrastructure state.

Consumers own application business rules, permissions,
server persistence, and workflow policy.

Enforcement: invariant tests, concurrency tests,
and architecture review.
