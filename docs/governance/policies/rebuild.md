# V2 Architecture Rebuild

## Scope

The V2 rebuild establishes a new architecture
inside the existing Rivinia repository.

The target release is 2.0.0-alpha.2.

The historical implementation is preserved outside
the active workspace as engineering evidence.

## Architecture direction

- Angular-first architecture.
- Shared runtime infrastructure in @rivinia/core.
- Headless behavior separated from optional UI.
- Explicit package and feature boundaries.
- No external component or behavioral libraries.
- Native platform APIs and Angular primitives
  where appropriate.
- Consumer-owned application business logic.

Multi-framework implementation is outside
the current scope.

## Package decisions

- Introduce @rivinia/core.
- Consolidate required Popup infrastructure into Core.
- Retire Popup as an independent V2 package.
- Rebuild Modal without its queue strategy.
- Review every consumer against the approved
  shared capability contracts.

Final package admission and entry-point contracts
require approved design decisions.

## Zero legacy

Do not retain deprecated APIs, legacy selectors,
compatibility wrappers, obsolete import paths,
or parallel implementations merely to preserve
compatibility with V1 or previous V2 alphas.

Removed typed contracts should fail compilation
where detectable by TypeScript or Angular.

Runtime configuration failures require explicit
behavior rather than silent legacy compatibility.

## Historical tests

Reuse valid behavioral and regression coverage.

Classify historical tests as:

- KEEP
- ADAPT
- MOVE
- REWRITE
- REMOVE
- ADD

Test removal must follow an approved contract
removal or a demonstrated invalid assertion.

## Documentation

Rebuild current documentation from approved
requirements and decisions.

Organize documents by responsibility.
Do not create monolithic specifications or
duplicate authoritative contracts.

Preserve historical evidence in the reference.

## Support

The new supported release line begins with
the approved V2 stable release.

Historical versions remain part of the project
record. Do not delete published versions or
rewrite their release history.

## Release

Do not publish during the rebuild.

The synchronized release group and publishing
pipeline must be redesigned and verified before
the target release is authorized.
