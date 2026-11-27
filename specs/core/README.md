# Core Specifications

Package: @rivinia/core

Target: 2.0.0-alpha.2

Status: PROPOSED CONTRACT SET

The shared Core direction is approved.

Individual contracts, public signatures, extraction boundaries
and entry-point decisions require completion of design review.

See:

- [Core architecture](../../docs/architecture/core/README.md)
- [Capability inventory](../../docs/architecture/core/capabilities.md)
- [Architecture decisions](../../docs/decisions/README.md)
- [Engineering conventions](../../docs/conventions/README.md)

## API contract design

- [Foundation contracts](foundation-boundaries.md)

## Specification groups

| Group | Specification | Design priority |
| --- | --- | --- |
| Platform | [Platform and geometry](platform/README.md) | P0 |
| Resources | [Resource ownership](resources/README.md) | P0 |
| Ownership | [Logical ownership](ownership/README.md) | P0 |
| Overlay | [Overlay coordination](overlay/README.md) | P0 |
| Interaction | [Focus and scroll](interaction/README.md) | P0 |
| Collections | [Collection infrastructure](collections/README.md) | P0/P1 |
| Operations | [Async operations](operations/README.md) | P1 |
| Environment | [Environment](environment/README.md) | P1/P2 |
| Diagnostics | [Diagnostics and trace](diagnostics/README.md) | P1/R&D |

## Requirement identifier codes

- CORE-PLAT: Platform
- CORE-RES: Resources
- CORE-OWN: Ownership
- CORE-OVL: Overlay
- CORE-INT: Interaction
- CORE-COL: Collections
- CORE-OPS: Operations
- CORE-ENV: Environment
- CORE-DIAG: Diagnostics

## Conditional and deferred candidates

- Shared observer pooling requires measurement and compatible lifetimes.
- Exclusive activation requires explicitly scoped domain policies.
- Pagination requires evidence from additional consumers.
- Virtualization requires a dedicated design.
- Cancellation and loading coordination require contract convergence.
- Storage and transition coordination require extraction review.
- Inspector UI remains optional research.
- Capability composition must not create eager runtime registration.
- Dependency governance is engineering tooling, outside Core runtime.

## Contract finalization

Before implementation of a capability, establish:

1. Approved requirements and acceptance cases.
2. Exact runtime and type contracts.
3. Ownership, visibility and lifecycle.
4. Dependency and public entry-point boundaries.
5. Affected consumers.
6. Historical regression mapping.

Do not interpret a capability name as an instruction
to create a class with that name.

## Readiness

C01 through C08 have been implemented and passed their reported Build
and static governance gates at baseline 60142c7. Core remains an
implementation candidate; architecture hardening, consumer integration
and unified runtime verification are pending.

Unified runtime acceptance remains pending. C10A and C10B have passed
scoped Core unit and browser verification; see the
[fixed-position contract](platform/fixed-position-contract.md),
[coordinate contract](platform/coordinate-contract.md) and
[regression mapping](regression-mapping.md).

The historical source paths identify relevant evidence,
not a claim that every historical test has been classified.
