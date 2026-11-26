# Dependency and Import Conventions

Convention: CV-09

## CV-DEP-001: Dependency approval

Every dependency requires an approved reason,
ownership, compatibility, and bundle-impact review.

Do not introduce external component, headless,
or overlay behavior libraries, including Angular CDK
as a behavioral dependency.

## CV-DEP-002: Direction

Headless behavior does not import ready-made UI.

Shared infrastructure does not depend on its
domain-specific Rivinia consumers.

Prevent package and entry-point dependency cycles.

## CV-DEP-003: Imports

Cross-package imports use approved public entry points.

Do not import another package's source tree,
private paths, or generated internal files.

## CV-DEP-004: Package metadata

Angular framework dependencies remain appropriate peers.

Required shared runtime packages use explicit
dependency contracts where appropriate.

Optional integration dependencies must not become
unconditional imports.

## CV-DEP-005: Packaging

Keep exports, declarations, assets, peer ranges,
and sideEffects metadata accurate.

Do not mark actual style or initialization
side effects as removable.

## CV-DEP-006: Formatting and structure

Use UTF-8, LF, final newlines, and two-space indentation.

The target formatter profile uses single quotes
and a print width of 100 for TypeScript.

Formatting rules must be centralized and applied
consistently across the workspace.

Enforcement: package checks, dependency graph analysis,
import-boundary linting, and formatter checks.
