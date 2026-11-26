# Governance Enforcement Design

## Ownership

    tooling/eslint/
    tooling/governance/
    tooling/git/
    tooling/testing/
    tooling/release/

Create actual responsibility folders as needed.

## Required checks

- Naming and namespace conventions.
- Dependency direction and cycles.
- Public entry-point and export integrity.
- Cross-package private imports.
- Approved compiler and lint configuration.
- Documentation and requirement identifiers.
- Legacy compatibility prohibitions.
- Package metadata and release inventory.
- Generated artifact boundaries.

Use AST and resolved dependency information where
simple text checks cannot prove semantic correctness.

## Git hooks

Pre-commit: fast formatting, scoped lint and applicable
static governance checks.

Commit-msg: Conventional Commit validation.

Pre-push: approved applicable validation.

CI independently verifies the checked-out commit.

Do not allow local hook success to substitute for CI.

Every custom rule needs positive and negative tests.

Maintain enforcement coverage for each applicable
convention identifier.

Semantic responsibility and architectural quality
remain engineering-review obligations.
