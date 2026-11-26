# V2-ADR-0008: Capability-driven build and unified verification

Status: APPROVED DIRECTION

## Context

Shared infrastructure changes affect multiple package consumers.

## Alternatives

Complete isolated library release gates before every integration; or implement capability groups and verify the integrated ecosystem.

## Decision

Prepare tests during Build, migrate affected consumers together, and execute the unified verification campaign during Test.

## Rationale

Verify the final coherent architecture rather than incompatible intermediate implementations.

## Consequences

Historical readiness does not transfer. Relevant Firefox failures block release.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
