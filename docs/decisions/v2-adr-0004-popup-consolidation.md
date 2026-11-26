# V2-ADR-0004: Consolidate Popup into Core

Status: APPROVED DIRECTION

## Context

Popup owns reusable positioning, dismissal, platform and resource mechanisms.

## Alternatives

Retain Popup; maintain a compatibility facade; or consolidate its required capabilities.

## Decision

Retire Popup as an independent rebuilt package and integrate its justified infrastructure into Core.

## Rationale

Eliminate competing ownership boundaries and legacy paths.

## Consequences

Update consumers to approved Core contracts. Preserve historical npm releases.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
