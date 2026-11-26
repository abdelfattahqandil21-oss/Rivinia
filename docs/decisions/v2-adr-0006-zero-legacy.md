# V2-ADR-0006: Zero legacy rebuild

Status: APPROVED DIRECTION

## Context

Legacy contracts and compatibility aliases increase complexity and obscure authoritative behavior.

## Alternatives

Maintain compatibility wrappers; gradually deprecate; or replace obsolete contracts in the prerelease.

## Decision

Do not rebuild deprecated APIs or compatibility facades.

## Rationale

The breaking V2 prerelease permits deliberate contract cleanup.

## Consequences

Document migrations and intentional breaking changes. Preserve historical published versions.

## Verification obligations

Verify the affected requirements, dependency boundaries,
package contracts and applicable consumer behavior.

This decision does not independently authorize
implementation of unspecified APIs or publication.
