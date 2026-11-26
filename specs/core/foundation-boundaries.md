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
