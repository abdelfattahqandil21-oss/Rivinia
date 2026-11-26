# V2-ADR-0005: Rebuild Modal without queue strategy

Status: APPROVED DIRECTION

## Context

Queued dialogs complicate ownership, guarded closing and nested confirmation workflows.

## Alternatives

Retain selectable queue strategies; use stack-only presentation; or delegate sequencing to applications.

## Decision

Remove Modal queue behavior. Applications own workflow sequencing. Modal owns dialog lifecycle, ownership and presentation.

## Rationale

Avoid pending confirmation dialogs being blocked by their owners.

## Consequences

Typed results and guarded nested dialogs remain design requirements. Other domains may retain justified queues.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
