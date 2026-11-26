# Rivinia Agent Instructions

## Purpose

Build correct, accessible, maintainable, and performant
Angular libraries under approved engineering contracts.

These instructions apply to all agents and automated
development workflows.

## Required reading

- [Project governance](docs/governance/README.md)
- [Authority and approvals](docs/governance/authority/approvals.md)
- [Agent operating policy](docs/governance/agents/operating-policy.md)
- [Development lifecycle](docs/governance/lifecycle/sdlc.md)
- [V2 rebuild policy](docs/governance/policies/rebuild.md)
- [Historical reference](docs/reference/README.md)
- [Engineering conventions](docs/conventions/README.md)
- [Ecosystem architecture](docs/architecture/README.md)
- [Architecture decisions](docs/decisions/README.md)
- [Library specifications](specs/README.md)
- [Testing architecture](docs/testing/README.md)
- [Engineering workflow](docs/engineering/README.md)
- [Release engineering](docs/releases/README.md)

Read applicable conventions, architecture, specifications,
and decisions before performing the associated work.

## Development context

- Repository: existing Rivinia checkout.
- Rebuild branch: `v2/rebuild`.
- Target release: `2.0.0-alpha.2`.
- Shared runtime infrastructure: `@rivinia/core`.
- Historical reference: external to the repository.

Inspect the actual repository state before acting.
Development authorization is not release authorization.

## Mandatory rules

- Follow the approved SDLC.
- Work within the authorized scope.
- Never invent public APIs or architectural contracts.
- Never restore legacy compatibility implementations.
- Never introduce unauthorized dependencies.
- Never weaken governance or verification rules.
- Never modify the historical reference.
- Preserve licensing and contributor recognition.
- Preserve unrelated and uncommitted work.
- Do not claim evidence that has not been obtained.

## Git and release safety

Commits, pushes, merges, tags, publishing,
destructive operations, and history changes
require explicit owner authorization.

Do not bypass Git hooks or CI requirements.

## Verification

Prepare tests during Build.
Execute the unified V2 verification campaign during Test.

Report passed, failed, skipped, and not-run
checks separately.

Static governance checks do not constitute
final library verification.

## Missing contracts

If a mandatory specification or convention
has not been established, stop the affected
implementation and report the missing decision.

Historical implementations and skills are
reference material, not active V2 contracts.
