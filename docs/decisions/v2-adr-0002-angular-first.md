# V2-ADR-0002: Angular-first architecture

Status: APPROVED DIRECTION

## Context

Rivinia targets Angular consumers while several reusable algorithms do not require Angular.

## Alternatives

Angular-only implementation; framework-neutral runtime framework; or Angular-first native primitives.

## Decision

Use Angular-first integration with framework-independent algorithms where naturally appropriate.

## Rationale

Avoid speculative abstractions and preserve native Angular quality.

## Consequences

No React, Vue or Solid implementation in the current rebuild. Do not recreate Angular DI or reactivity.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
