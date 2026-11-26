# V2-ADR-0001: Rebuild within the existing repository

Status: APPROVED DIRECTION

## Context

The previous workspace contained coupled implementation and historical engineering structures.

## Alternatives

Continue incremental refactoring; create a separate repository; or reset the active workspace within the existing Git history.

## Decision

Use the existing repository and v2/rebuild branch. Preserve the complete historical workspace externally.

## Rationale

Preserves history, authorship, licensing and evidence while allowing a clean architecture.

## Consequences

Historical implementations are reference-only. New verification is required.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
