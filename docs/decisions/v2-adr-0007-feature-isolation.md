# V2-ADR-0007: Explicit feature isolation

Status: APPROVED DIRECTION

## Context

Optional features and eager registries can increase consumer bundle and runtime costs.

## Alternatives

Mandatory global registration; unconditional imports; or explicit feature composition.

## Decision

Use explicit feature boundaries and independently owned state.

## Rationale

Consumers should not pay unnecessary costs for unused features.

## Consequences

Verify packed production consumers and actual emitted chunks. Do not equate entry points with lazy loading.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
