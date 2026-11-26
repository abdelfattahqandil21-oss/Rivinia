# Core Capability Inventory

These identifiers describe design candidates.
They do not authorize classes, APIs, or entry points.

P0 identifies foundation-first design candidates.
P1 identifies follow-up integration candidates.
P2 identifies candidates requiring further justification.
R&D identifies research or optional tooling scope.

| ID | Capability | Group | Priority |
| --- | --- | --- | --- |
| CORE-CAP-001 | Platform context | Platform | P0 |
| CORE-CAP-002 | Composed DOM | Platform | P0 |
| CORE-CAP-003 | Viewport and geometry | Platform | P0 |
| CORE-CAP-004 | Observation | Resources | P0 |
| CORE-CAP-005 | Scheduling | Resources | P0 |
| CORE-CAP-006 | Resource lifecycle | Resources | P0 |
| CORE-CAP-007 | Ownership tree | Ownership | P0 |
| CORE-CAP-008 | Scope management | Ownership | P0 |
| CORE-CAP-009 | Overlay coordination | Overlay | P0 |
| CORE-CAP-010 | Layer ordering | Overlay | P0 |
| CORE-CAP-011 | Dismissal coordination | Overlay | P0 |
| CORE-CAP-012 | Exclusive activation | Overlay | P1 |
| CORE-CAP-013 | Focus management | Interaction | P0 |
| CORE-CAP-014 | Scroll management | Interaction | P0 |
| CORE-CAP-015 | Identity | Collections | P0 |
| CORE-CAP-016 | Collection registry | Collections | P0 |
| CORE-CAP-017 | Collection navigation | Collections | P0 |
| CORE-CAP-018 | Typeahead | Collections | P1 |
| CORE-CAP-019 | Text matching | Collections | P1 |
| CORE-CAP-020 | Pagination primitives | Collections | P2 |
| CORE-CAP-021 | Virtualization | Collections | P2 |
| CORE-CAP-022 | Operation coordination | Operations | P1 |
| CORE-CAP-023 | Cancellation | Operations | P1 |
| CORE-CAP-024 | Loading coordination | Operations | P1 |
| CORE-CAP-025 | Timing and deadlines | Operations | P1 |
| CORE-CAP-026 | Storage primitives | Environment | P2 |
| CORE-CAP-027 | Media-query observation | Environment | P1 |
| CORE-CAP-028 | Document context | Environment | P1 |
| CORE-CAP-029 | Transition coordination | Environment | P2 |
| CORE-CAP-030 | Presentation resolution | Environment | P1 |
| CORE-CAP-031 | Diagnostics | Diagnostics | P1 |
| CORE-CAP-032 | Trace | Diagnostics | P1 |
| CORE-CAP-033 | Inspector | Diagnostics | R&D |
| CORE-CAP-034 | Capability composition | Composition | R&D |
| CORE-CAP-035 | Dependency governance | Tooling | R&D |

## Admission rules

Each runtime candidate requires:

1. Historical source evidence or a concrete new use case.
2. Identified consumers.
3. A justified ownership boundary.
4. Approved semantics and lifecycle.
5. Dependency and bundle-impact analysis.
6. Acceptance criteria.

Candidates may be combined, narrowed, deferred,
or rejected after specification review.

Dependency governance is engineering tooling,
not a Core runtime feature.

An inspector must not introduce mandatory
developer UI into production consumers.

Capability identifiers are separate from
individual requirement identifiers.
