# Public API Governance

## CV-API-003: Export boundary

Expose only approved symbols through package entry points.

Public API files contain explicit exports and type exports,
not implementation logic.

Avoid unrestricted wildcard exports.

Do not expose internals through consumer-visible deep imports.

## CV-API-004: API lifecycle

Every public API requires a justified use case,
documented semantics, type contract, failure behavior,
and acceptance criteria.

Review changes to defaults, events, CSS contracts,
providers, selectors, imports, and dependencies
as possible breaking changes.

## CV-API-005: Zero legacy

Do not recreate compatibility aliases, deprecated
methods, obsolete selectors, or parallel legacy paths.

Intentional new APIs must not be named as legacy,
new, improved, or version-suffixed replacements.

## CV-API-006: API verification

Maintain approved export and declaration baselines.

Detect unexpected API additions, removals, and changes.

Validate supported imports and rejected imports
using production package artifacts.

Enforcement: export AST checks, API snapshots,
declaration comparison, consumer compile tests.
