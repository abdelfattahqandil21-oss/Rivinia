# V2-ADR-0003: Shared runtime infrastructure

Status: APPROVED DIRECTION

## Context

Multiple libraries contain overlapping ownership, overlay, collection and operation mechanisms.

## Alternatives

Retain duplicated infrastructure; publish many utility packages; or introduce a cohesive shared foundation.

## Decision

Introduce @rivinia/core for justified shared runtime mechanisms.

## Rationale

Centralize infrastructure without transferring domain-specific business policies into Core.

## Consequences

Core has no dependency on domain consumers. Individual capabilities require design and admission review.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
