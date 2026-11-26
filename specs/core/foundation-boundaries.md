# Foundation Implementation Boundaries

Status: PROPOSED API CONTRACT SET

## First implementation slice

Platform context, composed DOM traversal, resource ownership, logical ownership tree and pure navigation. Geometry and overlay positioning must be finalized together. Collection registration requires consumer review. This does not admit all 35 candidates.

## Dependencies

Resource ownership, logical ownership and navigation are pure TypeScript without Angular or browser runtime dependencies. Platform primitives do not depend on domain libraries. Angular adapters use native lifetimes without imposing Angular DI on pure primitives.

## Packaging and admission

Do not create an entry point per capability. Root exports require justified consumer use. Evaluate overlay and collection entry boundaries using real consumer and bundle needs. Approve exact signatures and export baselines before implementation. Unresolved overlay, geometry, registration, focus and operation contracts are not DESIGNED. No implementation or runtime verification is claimed.

See:

- [Platform](platform/contracts.md)
- [Resources](resources/contracts.md)
- [Ownership](ownership/contracts.md)
- [Navigation](collections/navigation-contract.md)

## First slice implementation decision

The first slice admits the documented platform, composed DOM, resource scope,
ownership tree and navigation signatures for implementation. The remaining
capabilities retain their proposed status. All admitted primitives use a single
explicit root export surface until packed-consumer evidence justifies changes.
No Angular runtime peer is required by this pure/native slice.

Resource scope terminal cleanup always throws AggregateError when one or more
owned callbacks fail; independent handle disposal propagates its callback error.
Registration after disposal and stale ownership parents throw Error. Duplicate
collection keys throw Error; non-finite numeric keys throw RangeError. Composed
traversal visits a shadow root before its host and follows exposed assigned slots.

Runtime verification and final package readiness remain pending.

## C02 and C03 implementation boundaries

- [Owned scheduling](resources/scheduling-contract.md)
- [Pure positioning](platform/geometry-contract.md)

DOM positioning, observation and overlay integration remain pending.

## C04a coordination

- [Logical overlay coordination](overlay/coordination-contract.md)

Browser integration and runtime verification remain pending.

## C04b document integration

- [Document overlay adapter](overlay/document-contract.md)

Native top-layer integration, observation, positioning and runtime verification remain pending.

## C04c native integration

- [Native dialog and manual popover](overlay/native-contract.md)

Real-browser top-layer verification and DOM positioning remain pending.

## C04d-1 fixed positioning

- [Fixed DOM positioning](platform/fixed-position-contract.md)

Transform conversion, clipping discovery and real-browser verification remain pending.

## C04d-2 coordinate conversion and C05 interaction

- [Coordinate conversion and clipping](platform/coordinate-contract.md)
- [Focus and scroll contracts](interaction/contracts.md)

These opt-in mechanisms have restricted geometry and interaction contracts. Real-browser verification and domain integration remain pending.

## C06 collections and C07 operations/environment

- [Collection registry and typeahead](collections/registry-typeahead-contract.md)
- [Latest-operation ownership](operations/latest-operation-contract.md)
- [Media query observation](environment/media-query-contract.md)

Consumer integration and runtime verification remain pending. No storage, virtualization, HTTP orchestration or breakpoint policy is admitted by this slice.

## C08 diagnostics

- [Bounded diagnostic trace](diagnostics/trace-contract.md)

Opt-in recorder only; no automatic instrumentation or inspector. Requirement coverage and consumer adoption remain pending.

## C09a lifetime hardening

The C01–C08 baseline 60142c7 passed its reported Build gates. Retired resource
and collection handles clear their cleanup or registration actions before
executing terminal callbacks. Fixed-position handles release their connection
actions and retain only a detached last-position value after retirement.
Returned position results are detached value snapshots. Public signatures
are unchanged. Regression tests are prepared, not runtime-verified.
Application scope, detach detection, consumer integration and unified
verification remain pending. This does not imply measured heap retention.

## C09b application scope and detach lifetime

Overlay scope identity is explicit; the document-wide modal barrier remains shared.
Mutation observation retires detached registrations. Real-browser and consumer
verification remain pending. See [document contract](overlay/document-contract.md).
